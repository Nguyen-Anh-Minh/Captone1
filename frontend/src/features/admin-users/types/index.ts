import type { Role } from '@/types/role';

/** Item of GET /admin/users (User entity; role comes as role_id). */
export type UserStatus = 'PENDING' | 'ACTIVE' | 'LOCKED';

export interface AdminUser {
  id: string;
  email: string;
  roleId: number;
  fullName: string;
  phone: string | null;
  status: UserStatus;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface UserQuery {
  q?: string;
  role?: Role;
  status?: UserStatus;
  page: number;
}

export type UserAction = 'APPROVE' | 'LOCK' | 'UNLOCK';

export interface ModerateUserInput {
  id: string;
  action: UserAction;
  /** Required by Core when locking (≤ 500). */
  reason?: string;
}

/** ROLE_IDS on Core: STUDENT 1, BUSINESS 2, ADMIN 3. */
export const ROLE_BY_ID: Record<number, Role> = { 1: 'STUDENT', 2: 'BUSINESS', 3: 'ADMIN' };

export const ROLE_LABEL: Record<Role, string> = {
  STUDENT: 'Sinh viên',
  BUSINESS: 'Nhà tuyển dụng',
  ADMIN: 'Quản trị viên',
};
