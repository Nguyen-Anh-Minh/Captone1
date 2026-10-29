import { useMutation } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { setSession, type Session } from '@/lib/auth/session';
import type { LoginInput, RegisterInput } from '../types';

export function useLogin() {
  return useMutation({
    mutationFn: (input: LoginInput) => apiClient<Session>('/auth/login', { method: 'POST', body: JSON.stringify(input) }),
    onSuccess: (session) => setSession(session),
  });
}

export function useRegister() {
  return useMutation({
    mutationFn: (input: RegisterInput) =>
      apiClient<{ id: string; status: 'ACTIVE' | 'PENDING' }>('/auth/register', { method: 'POST', body: JSON.stringify(input) }),
  });
}
