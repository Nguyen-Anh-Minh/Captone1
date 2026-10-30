import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { getSession, setSession, type Session } from '@/lib/auth/session';
import type { CurrentUser, LoginInput, RegisterInput } from '../types';

export const authKeys = {
  me: ['auth', 'me'] as const,
};

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: LoginInput) => apiClient<Session>('/auth/login', { method: 'POST', body: JSON.stringify(input) }),
    onSuccess: (session) => {
      setSession(session);
      queryClient.removeQueries({ queryKey: authKeys.me }); // never show the previous account
    },
  });
}

export function useRegister() {
  return useMutation({
    mutationFn: (input: RegisterInput) =>
      apiClient<{ id: string; status: 'ACTIVE' | 'PENDING' }>('/auth/register', { method: 'POST', body: JSON.stringify(input) }),
  });
}

export function useCurrentUser() {
  return useQuery({
    queryKey: authKeys.me,
    queryFn: () => apiClient<CurrentUser>('/auth/me'),
    enabled: getSession() !== null,
    staleTime: 5 * 60_000,
  });
}

/** Revokes the refresh token on Core, then forgets the session and every cached query. */
export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const session = getSession();
      if (!session) return;
      await apiClient<void>('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken: session.refreshToken }) })
        .catch(() => undefined); // logging out locally must still work when the API is unreachable
    },
    onSettled: () => {
      setSession(null);
      queryClient.clear();
    },
  });
}
