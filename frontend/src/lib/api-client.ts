import { API_URL } from '@/config/env';
import { ApiError } from '@/types/api';
import { getAccessToken, getSession, setSession, type Session } from './auth/session';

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

/** Authenticated GET of a file (CSV / JSON export): the raw body as a Blob, errors as Error like apiClient. */
export async function apiDownload(path: string): Promise<Blob> {
  let res = await send(path, {});
  if (res.status === 401 && getSession() && (await refreshOnce())) res = await send(path, {});
  if (!res.ok) await parse<never>(res);
  return res.blob();
}

async function send(path: string, init: RequestInit): Promise<Response> {
  // Signed in but no token in memory (page just reloaded): get one first, so the call does not start with a 401.
  // On a public page an expired session just becomes a guest visit; only the portals send the user to the login page.
  if (getSession() && !getAccessToken()) await refreshOnce(/^\/(student|employer|admin)(\/|$)/.test(window.location.pathname));
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData)) headers.set('content-type', 'application/json');
  const token = getAccessToken();
  if (token) headers.set('authorization', `Bearer ${token}`);
  return fetch(`${API_URL}${path}`, { ...init, headers });
}

function refreshOnce(toLogin = true): Promise<boolean> {
  refreshing ??= refresh(toLogin).finally(() => { refreshing = null; });
  return refreshing;
}

/**
 * The refresh token is an httpOnly cookie: the browser sends it by itself, page scripts never see it.
 * A second try after a short pause covers two tabs refreshing at the same moment: the other tab may have just
 * rotated the cookie, and the new one is sent on the retry.
 */
async function refresh(toLogin: boolean): Promise<boolean> {
  if (!getSession()) return false;
  const call = () => fetch(`${API_URL}/auth/refresh`, { method: 'POST', credentials: 'same-origin' });
  let res = await call();
  if (res.status === 401) {
    await new Promise((r) => setTimeout(r, 400));
    res = await call();
  }
  if (!res.ok) {
    setSession(null);
    if (toLogin) redirectToLogin();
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
  if (res.ok) {
    // A 2xx with an empty body (an action endpoint returning nothing with 200, e.g. "Duyệt") is a success, not a
    // JSON error: reading it with res.json() used to throw although the server had done the work.
    const text = res.status === 204 ? '' : await res.text();
    return (text.trim() ? JSON.parse(text) : undefined) as T;
  }
  const body = (await res.json().catch(() => ({}))) as {
    code?: unknown;
    message?: unknown;
    error?: unknown;
    statusCode?: unknown;
  };

  let message = 'Đã có lỗi xảy ra, vui lòng thử lại.';
  if (typeof body.message === 'string' && body.message.trim()) {
    message = body.message;
  } else if (Array.isArray(body.message) && body.message.length > 0) {
    message = body.message.map((m) => String(m)).join('; ');
  } else if (typeof body.error === 'string' && body.error.trim()) {
    message = body.error;
  }

  const code =
    typeof body.code === 'string'
      ? body.code
      : typeof body.error === 'string'
      ? body.error
      : 'ERROR';

  throw new ApiError(res.status, code, message);
}
