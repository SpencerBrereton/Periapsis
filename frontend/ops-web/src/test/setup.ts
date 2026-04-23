import '@testing-library/jest-dom';
import { beforeAll, afterEach, afterAll, vi } from 'vitest';
import { setupServer } from 'msw/node';
import { handlers } from '../mocks/handlers';

// Setup MSW for node (vitest)
export const server = setupServer(...handlers);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// Mock ResizeObserver (required for AG Grid/TanStack virtual)
class MockResizeObserver {
  callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }
  observe(element: HTMLElement) {
    // Initial trigger to simulate size discovery
    setTimeout(() => {
      const entry = {
        target: element,
        contentRect: {
          width: 1200,
          height: 800,
          top: 0,
          left: 0,
          bottom: 800,
          right: 1200,
          x: 0,
          y: 0,
          toJSON: () => {},
        },
        borderBoxSize: [] as ResizeObserverSize[],
        contentBoxSize: [] as ResizeObserverSize[],
        devicePixelContentBoxSize: [] as ResizeObserverSize[],
      } satisfies ResizeObserverEntry;
      this.callback([entry], this);
    }, 0);
  }
  unobserve() { }
  disconnect() { }
}
globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;

// Mock Worker
class MockWorker {
  onmessage: Worker['onmessage'] = null;
  onmessageerror: Worker['onmessageerror'] = null;
  onerror: Worker['onerror'] = null;
  postMessage = vi.fn();
  terminate = vi.fn();
  addEventListener = vi.fn();
  removeEventListener = vi.fn();
  dispatchEvent = vi.fn(() => true);
}

globalThis.Worker = MockWorker as unknown as typeof Worker;
