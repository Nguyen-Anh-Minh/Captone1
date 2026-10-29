/** Role codes as the Core API returns them (BUSINESS = employer, see OPEN_DECISIONS §9). */
export type Role = 'STUDENT' | 'BUSINESS' | 'ADMIN';

export const ROLE_HOME: Record<Role, string> = {
  STUDENT: '/student',
  BUSINESS: '/employer',
  ADMIN: '/admin',
};

export function isRole(value: unknown): value is Role {
  return value === 'STUDENT' || value === 'BUSINESS' || value === 'ADMIN';
}
