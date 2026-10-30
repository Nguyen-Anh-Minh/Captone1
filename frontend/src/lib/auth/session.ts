import { isRole, type Role } from '@/types/role';

export interface Session {
  accessToken: string;
  refreshToken: string;
  role: Role;
}

const STORAGE_KEY = 'sscip.session';
/** Role only (no token) so middleware can route; the Core API remains the authority. */
export const ROLE_COOKIE = 'sscip.role';

export function getSession(): Session | null {
  if (typeof window === 'undefined') return null;
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    return isSession(value) ? value : null;
  } catch {
    return null;
  }
}

export function setSession(session: Session | null): void {
  if (session) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    document.cookie = `${ROLE_COOKIE}=${session.role}; path=/; SameSite=Lax`;
  } else {
    localStorage.removeItem(STORAGE_KEY);
    document.cookie = `${ROLE_COOKIE}=; path=/; Max-Age=0`;
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('auth-change'));
  }
}

function isSession(value: unknown): value is Session {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.accessToken === 'string' && typeof v.refreshToken === 'string' && isRole(v.role);
}
