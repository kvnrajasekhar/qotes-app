import { MutationCache, QueryClient, onlineManager } from '@tanstack/react-query';
import { ApiRequestError, retryRead } from './api/httpClient';
import { showGlobalErrorToast } from '../shared/stores/global-error-toast.store';

export function createQueryClient() {
  return new QueryClient({
    mutationCache: new MutationCache({
      // This runs before feature onMutate handlers, so offline writes never paint optimistic success.
      onMutate: () => {
        if (!onlineManager.isOnline()) {
          throw new ApiRequestError(0, "You're offline. Nothing was sent. Reconnect and try again.", showGlobalErrorToast);
        }
      },
    }),
    defaultOptions: {
      queries: { staleTime: 120_000, gcTime: 86_400_000, retry: retryRead, refetchOnReconnect: true, refetchOnWindowFocus: false },
      // Reject offline actions immediately rather than silently submitting them on reconnect.
      mutations: { networkMode: 'always', retry: false },
    },
  });
}
