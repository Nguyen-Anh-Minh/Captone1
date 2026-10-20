const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1';

export type Session = { accessToken: string; refreshToken: string; role: 'STUDENT' | 'BUSINESS' | 'ADMIN' };

export function getSession(): Session | null {
  if (typeof window === 'undefined') return null;
  try { return JSON.parse(localStorage.getItem('sscip.session') ?? 'null'); } catch { return null; }
}
export function setSession(s: Session | null) {
  if (s) localStorage.setItem('sscip.session', JSON.stringify(s));
  else localStorage.removeItem('sscip.session');
}

/** Fetch wrapper: adds the access token and refreshes it once on 401. */
export async function api<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const session = getSession();
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData)) headers.set('content-type', 'application/json');
  if (session) headers.set('authorization', `Bearer ${session.accessToken}`);
  const res = await fetch(`${BASE}${path}`, { ...init, headers });
  if (res.status === 401 && retry && session) {
    const r = await fetch(`${BASE}/auth/refresh`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refreshToken: session.refreshToken }),
    });
    if (r.ok) { setSession(await r.json()); return api<T>(path, init, false); }
    setSession(null);
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(Array.isArray(body.message) ? body.message.join(', ') : body.message ?? res.statusText);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}
