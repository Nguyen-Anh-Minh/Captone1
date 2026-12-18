import { MutationCache, QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/types/api';

/** Same key as features/notifications/api (shared code cannot import a feature). */
const NOTIFICATIONS_KEY = ['notifications'] as const;

export function createQueryClient(): QueryClient {
  const client: QueryClient = new QueryClient({
    // Any successful action (apply, save a job, approve…) may have created a notification: refresh the bell now
    // instead of waiting for its polling interval.
    mutationCache: new MutationCache({
      onSuccess: () => { void client.invalidateQueries({ queryKey: NOTIFICATIONS_KEY }); },
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // 4xx will not change on retry.
        retry: (failures, error) => !(error instanceof ApiError && error.status < 500) && failures < 2,
      },
    },
  });
  return client;
}
