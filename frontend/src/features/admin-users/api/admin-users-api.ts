import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, apiDownload } from '@/lib/api-client';
import type {
  AdminUser, AdminUserDetail, BulkAction, BulkResult, CreateUserInput, UpdateUserInput, UserAction, UserQuery,
} from '../types';

export const adminUserKeys = {
  all: ['admin', 'users'] as const,
  list: (q: UserQuery) => ['admin', 'users', 'list', q] as const,
  detail: (id: string) => ['admin', 'users', 'detail', id] as const,
};

/** Query string shared by the list and the CSV export (same filters, Core validates them again). */
export function userParams(q: Partial<UserQuery>): URLSearchParams {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== '' && v !== null) p.set(k, String(v));
  return p;
}

export function useAdminUsers(q: UserQuery) {
  return useQuery({
    queryKey: adminUserKeys.list(q),
    queryFn: () => apiClient<{ items: AdminUser[]; total: number; page: number; size: number }>(`/admin/users?${userParams(q)}`),
    placeholderData: keepPreviousData,
  });
}

export function useAdminUser(id: string | null) {
  return useQuery({
    queryKey: adminUserKeys.detail(id ?? ''),
    queryFn: () => apiClient<AdminUserDetail>(`/admin/users/${id}`),
    enabled: !!id,
  });
}

function useInvalidate() {
  const qc = useQueryClient();
  return () => Promise.all([qc.invalidateQueries({ queryKey: adminUserKeys.all }), qc.invalidateQueries({ queryKey: ['admin', 'stats'] })]);
}

export function useCreateUser() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (body: CreateUserInput) =>
      apiClient<AdminUserDetail & { inviteSent: boolean }>('/admin/users', { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: invalidate,
  });
}

export function useUpdateUser() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, ...body }: UpdateUserInput) =>
      apiClient<AdminUserDetail>(`/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    onSuccess: invalidate,
  });
}

/** lock / unlock / approve / restore / password-reset / delete of one account. */
export function useUserAction() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, action, reason }: { id: string; action: UserAction; reason?: string }) => {
      if (action === 'delete') return apiClient<unknown>(`/admin/users/${id}`, { method: 'DELETE', body: JSON.stringify({ reason }) });
      const body = action === 'lock' ? JSON.stringify({ reason }) : undefined;
      return apiClient<unknown>(`/admin/users/${id}/${action}`, { method: 'POST', body });
    },
    onSuccess: invalidate,
  });
}

export function useBulkUsers() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (body: { ids: string[]; action: BulkAction; reason?: string }) =>
      apiClient<BulkResult>('/admin/users/bulk', { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: invalidate,
  });
}

/** Downloads the filtered list as CSV (at most 5 000 rows, audited on Core). */
export async function downloadUsersCsv(q: UserQuery): Promise<void> {
  const blob = await apiDownload(`/admin/users/export?${userParams({ ...q, page: undefined, size: undefined })}`);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `nguoi-dung-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
