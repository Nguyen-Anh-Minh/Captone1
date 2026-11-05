import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { AdminUser, ModerateUserInput, UserQuery } from '../types';

export const adminUserKeys = {
  all: ['admin', 'users'] as const,
  list: (q: UserQuery) => ['admin', 'users', q] as const,
};

/** Core page size for GET /admin/users (UsersService PAGE_SIZE). */
export const USERS_PAGE_SIZE = 20;

export function useAdminUsers(q: UserQuery) {
  const params = new URLSearchParams({ page: String(q.page) });
  if (q.q) params.set('q', q.q);
  if (q.role) params.set('role', q.role);
  if (q.status) params.set('status', q.status);
  return useQuery({
    queryKey: adminUserKeys.list(q),
    queryFn: () => apiClient<{ items: AdminUser[]; total: number }>(`/admin/users?${params}`),
    placeholderData: keepPreviousData,
  });
}

export function useModerateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: ModerateUserInput) =>
      apiClient<void>(`/admin/users/${id}/status`, { method: 'PATCH', body: JSON.stringify(body) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminUserKeys.all }),
  });
}
