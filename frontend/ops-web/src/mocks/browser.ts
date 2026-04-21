import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';

export const worker = setupWorker(...handlers);

/**
 * Start MSW — only when VITE_USE_MOCKS=true.
 * Call this before rendering the React tree.
 */
export async function prepareMocks(): Promise<void> {
  if (import.meta.env.VITE_USE_MOCKS !== 'true') return;

  await worker.start({
    onUnhandledRequest: 'warn',
    serviceWorker: {
      url: '/mockServiceWorker.js',
    },
  });

  console.info('[MSW] Mock Service Worker active — fixture data in use');
}
