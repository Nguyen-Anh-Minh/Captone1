'use client';

import { useEffect, useState } from 'react';
import { getSession } from '@/lib/auth/session';
import type { Role } from '@/types/role';

/**
 * Role of the signed-in user, or null (guest / not yet read). Read after mount so server and client
 * render the same HTML; follows login/logout through the 'auth-change' event. UX only — Core enforces access.
 */
export function useSessionRole(): Role | null {
  const [role, setRole] = useState<Role | null>(null);
  useEffect(() => {
    const read = () => setRole(getSession()?.role ?? null);
    read();
    window.addEventListener('auth-change', read);
    window.addEventListener('storage', read);
    return () => {
      window.removeEventListener('auth-change', read);
      window.removeEventListener('storage', read);
    };
  }, []);
  return role;
}
