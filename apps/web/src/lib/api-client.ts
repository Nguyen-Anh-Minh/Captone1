import { API_URL } from '@/config/env';
import { ApiError } from '@/types/api';
import { getSession, setSession, type Session } from './auth/session';

/** One refresh in flight at a time, shared by concurrent 401s. */
let refreshing: Promise<boolean> | null = null;

/**
 * The single HTTP client (ARCHITECTURE §3.5): JWT header, one refresh-and-retry on 401,
 * errors normalised to ApiError { status, code, message }.
 */
export async function apiClient<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await send(path, init);
  if (res.status === 401 && getSession() && (await refreshOnce())) return parse<T>(await send(path, init));
  return parse<T>(res);
}

function send(path: string, init: RequestInit): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData)) headers.set('content-type', 'application/json');
  const session = getSession();
  if (session) headers.set('authorization', `Bearer ${session.accessToken}`);
  return fetch(`${API_URL}${path}`, { ...init, headers });
}

function refreshOnce(): Promise<boolean> {
  refreshing ??= refresh().finally(() => { refreshing = null; });
  return refreshing;
}

async function refresh(): Promise<boolean> {
  const session = getSession();
  if (!session) return false;
  const res = await fetch(`${API_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ refreshToken: session.refreshToken }),
  });
  if (!res.ok) {
    setSession(null);
    redirectToLogin();
    return false;
  }
  setSession((await res.json()) as Session);
  return true;
}

/** The session is over (refresh token expired or revoked): send the user to log in again, then back here. */
function redirectToLogin(): void {
  if (typeof window === 'undefined' || window.location.pathname === '/login') return;
  const next = encodeURIComponent(window.location.pathname + window.location.search);
  window.location.assign(`/login?next=${next}`);
}

async function parse<T>(res: Response): Promise<T> {
  if (res.ok) return (res.status === 204 ? undefined : await res.json()) as T;
  const body = (await res.json().catch(() => ({}))) as { code?: unknown; message?: unknown };
  throw new ApiError(
    res.status,
    typeof body.code === 'string' ? body.code : 'ERROR',
    typeof body.message === 'string' ? body.message : 'Đã có lỗi xảy ra, vui lòng thử lại.',
  );
}
