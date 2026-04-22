import { keepPreviousData, QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Keep operational data around longer so an idle tab can resume without
      // dropping straight back into loading states.
      staleTime: 30_000,
      gcTime: 60 * 60_000,
      placeholderData: keepPreviousData,
      retry: (failureCount, error: unknown) => {
        // Don't retry 4xx errors
        if (error instanceof Response && error.status < 500) return false;
        return failureCount < 2;
      },
      refetchOnWindowFocus: 'always',
      refetchOnMount: 'always',
      refetchOnReconnect: 'always',
    },
    mutations: {
      retry: false,
    },
  },
});
