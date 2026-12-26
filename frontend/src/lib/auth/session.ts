import { isRole, type Role } from '@/types/role';

export interface Session {
  accessToken: string;
  role: Role;
}

/**
 * The access token lives in this module only (one page load): an XSS bug that reads browser storage finds no token.
 * After a reload it is null and api-client asks for a new one with the httpOnly refresh cookie.
 */
let accessToken: string | null = null;
export const getAccessToken = () => accessToken;

const STORAGE_KEY = 'sscip.session';
/** Role only (no token) so middleware can route; the Core API remains the authority. */
export const ROLE_COOKIE = 'sscip.role';

/** Who is signed in, as far as this browser knows: the role only. */
export function getSession(): Pick<Session, 'role'> | null {
  if (typeof window === 'undefined') return null;
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as { role?: unknown } | null;
    return value && isRole(value.role) ? { role: value.role } : null;
  } catch {
    return null;
  }
}

export function setSession(session: Session | null): void {
  accessToken = session?.accessToken ?? null;
  if (session) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ role: session.role }));
    document.cookie = `${ROLE_COOKIE}=${session.role}; path=/; SameSite=Lax`;
  } else {
    localStorage.removeItem(STORAGE_KEY);
    document.cookie = `${ROLE_COOKIE}=; path=/; Max-Age=0`;
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('auth-change'));
  }
}
