/**
 * workerPool.ts
 *
 * Manages a fixed-size pool of generic Web Workers.
 * All computationally intensive view components (Gantt layout, timeline
 * conflict detection, constraint validation) MUST route work through this
 * pool — never block the main thread directly.
 *
 * Usage:
 *   const pool = new WorkerPool('/workers/ganttWorker.js', { size: 4 });
 *   const result = await pool.exec({ type: 'LAYOUT', payload: [...] }, [buffer]);
 */

export interface WorkerTask<TPayload = unknown> {
  type: string;
  payload: TPayload;
}

export interface WorkerResult<TResult = unknown> {
  type: string;
  result: TResult;
  error?: string;
}

interface PendingTask {
  message: WorkerTask;
  transferables: Transferable[];
  resolve: (value: WorkerResult<unknown>) => void;
  reject: (reason: unknown) => void;
}

interface PoolWorker {
  worker: Worker;
  busy: boolean;
}

export class WorkerPool {
  private readonly workers: PoolWorker[];
  private readonly queue: PendingTask[] = [];

  constructor(scriptUrl: string, { size = navigator.hardwareConcurrency ?? 4 } = {}) {
    this.workers = Array.from({ length: Math.max(1, size) }, () => ({
      worker: new Worker(scriptUrl, { type: 'module' }),
      busy: false,
    }));
  }

  /**
   * Enqueue a task. Returns a promise that resolves when a worker completes it.
   * Pass transferable objects (e.g. ArrayBuffers) in the second argument to
   * avoid structured-clone overhead on large payloads.
   */
  exec<TPayload = unknown, TResult = unknown>(
    message: WorkerTask<TPayload>,
    transferables: Transferable[] = [],
  ): Promise<WorkerResult<TResult>> {
    return new Promise<WorkerResult<TResult>>((resolve, reject) => {
      const task: PendingTask = {
        message,
        transferables,
        resolve: resolve as (value: WorkerResult<unknown>) => void,
        reject,
      };
      const freeWorker = this.workers.find((w) => !w.busy);
      if (freeWorker) {
        this.dispatch(freeWorker, task);
      } else {
        this.queue.push(task);
      }
    });
  }

  /** Terminate all workers and clear the queue. */
  destroy(): void {
    for (const w of this.workers) w.worker.terminate();
    this.queue.length = 0;
  }

  private dispatch(pw: PoolWorker, task: PendingTask): void {
    pw.busy = true;

    const onMessage = (ev: MessageEvent<WorkerResult>) => {
      pw.busy = false;
      pw.worker.removeEventListener('message', onMessage);
      pw.worker.removeEventListener('error', onError);

      if (ev.data.error) {
        task.reject(new Error(ev.data.error));
      } else {
        task.resolve(ev.data);
      }

      // Drain the queue
      const next = this.queue.shift();
      if (next) this.dispatch(pw, next);
    };

    const onError = (ev: ErrorEvent) => {
      pw.busy = false;
      pw.worker.removeEventListener('message', onMessage);
      pw.worker.removeEventListener('error', onError);
      task.reject(ev.error ?? new Error(ev.message));

      const next = this.queue.shift();
      if (next) this.dispatch(pw, next);
    };

    pw.worker.addEventListener('message', onMessage);
    pw.worker.addEventListener('error', onError);
    pw.worker.postMessage(task.message, task.transferables);
  }
}

// ── Singleton pools (lazy-initialised per view) ───────────────────────────────
// Views that need a pool should call getPool() with their worker script URL.
// The pool is cached so repeated calls return the same instance.

const poolRegistry = new Map<string, WorkerPool>();

export function getPool(scriptUrl: string, size?: number): WorkerPool {
  if (!poolRegistry.has(scriptUrl)) {
    poolRegistry.set(scriptUrl, new WorkerPool(scriptUrl, size ? { size } : {}));
  }
  return poolRegistry.get(scriptUrl)!;
}

/** Call during app unmount / hot-reload to tear down all pools cleanly. */
export function destroyAllPools(): void {
  for (const pool of poolRegistry.values()) pool.destroy();
  poolRegistry.clear();
}
