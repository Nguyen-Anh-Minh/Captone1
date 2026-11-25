'use client';

import { useCurrentUser } from '@/features/auth/api/auth-api';

/** "Xin chào, <tên>" (UI Design Document v1.2, 2.1.15): the name was missing, leaving a bare "Xin chào,". */
export function EmployerGreeting() {
  const me = useCurrentUser();
  const name = me.data?.fullName?.trim();
  return <h1 className="text-[26px] font-bold text-sc-primary">Xin chào{name ? `, ${name}` : ''}!</h1>;
}
