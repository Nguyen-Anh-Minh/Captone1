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

/** Runtime config: Google sign-in is shown only when Core has GOOGLE_CLIENT_ID. */
export function useAuthProviders() {
  return useQuery({
    queryKey: ['auth', 'providers'],
    queryFn: () => apiClient<{ googleClientId: string | null }>('/auth/providers'),
    staleTime: 10 * 60_000,
    retry: false,
  });
}

/** "Đăng nhập với Google": the ID token from Google's popup becomes our session (no OTP step). */
export function useGoogleLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (credential: string) => apiClient<Session>('/auth/google', { method: 'POST', body: JSON.stringify({ credential }) }),
    onSuccess: (session) => {
      setSession(session);
      queryClient.removeQueries({ queryKey: authKeys.me });
    },
  });
}

export function useRegister() {
  return useMutation({
    mutationFn: (input: RegisterInput) =>
      // Same answer whether or not the address already has an account (no enumeration): no id in it.
      apiClient<{ status: 'ACTIVE' | 'PENDING'; emailVerified: boolean; mailSent?: boolean }>('/auth/register', { method: 'POST', body: JSON.stringify(input) }),
  });
}

/** ST-23: always 204 on Core (no account enumeration). */
export function useForgotPassword() {
  return useMutation({
    mutationFn: (email: string) => apiClient<void>('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),
  });
}

/** ST-23: one-time token from the e-mailed link; every session of the account is signed out on success. */
export function useResetPassword() {
  return useMutation({
    mutationFn: (input: { token: string; password: string }) =>
      apiClient<void>('/auth/reset-password', { method: 'POST', body: JSON.stringify(input) }),
  });
}

/** OTP: the 6-digit code e-mailed at registration (or after "Gửi lại mã"). */
export function useVerifyEmailCode() {
  return useMutation({
    mutationFn: (input: { email: string; code: string }) =>
      apiClient<void>('/auth/verify-email-code', { method: 'POST', body: JSON.stringify(input) }),
  });
}

/** Link version (token in the e-mail). */
export function useVerifyEmailToken() {
  return useMutation({
    mutationFn: (token: string) => apiClient<void>('/auth/verify-email', { method: 'POST', body: JSON.stringify({ token }) }),
  });
}

/** Sends a new code (always 204 on Core: no account enumeration; at most 3 per 15 minutes per address). */
export function useResendVerification() {
  return useMutation({
    mutationFn: (email: string) => apiClient<void>('/auth/resend-verification', { method: 'POST', body: JSON.stringify({ email }) }),
  });
}

/** Forgot-password, OTP version: e-mail + 6-digit code + new password. */
export function useResetPasswordWithCode() {
  return useMutation({
    mutationFn: (input: { email: string; code: string; password: string }) =>
      apiClient<void>('/auth/reset-password-code', { method: 'POST', body: JSON.stringify(input) }),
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
      if (!getSession()) return;
      // The refresh token is the httpOnly cookie: Core revokes it and clears the cookie.
      await apiClient<void>('/auth/logout', { method: 'POST' })
        .catch(() => undefined); // logging out locally must still work when the API is unreachable
    },
    onSettled: () => {
      setSession(null);
      queryClient.clear();
    },
  });
}
