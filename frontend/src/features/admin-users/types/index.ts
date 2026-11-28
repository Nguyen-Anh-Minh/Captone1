import type { Role } from '@/types/role';

/** users.status on Core; a soft-deleted account keeps its status and has `deleted: true`. */
export type UserStatus = 'PENDING' | 'ACTIVE' | 'LOCKED';
/** Filter of GET /admin/users: DELETED lists soft-deleted accounts only. */
export type UserStatusFilter = UserStatus | 'DELETED';
export type UserSort = 'createdAt' | 'fullName' | 'email' | 'lastLoginAt';

/** Row of GET /admin/users (AdminUsersService.list): never the password hash or tokens. */
export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: Role;
  roleId: number;
  status: UserStatus;
  deleted: boolean;
  deletedAt: string | null;
  emailVerified: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  companyName: string | null;
}

export interface AuditItem {
  id: string;
  actorName: string | null;
  actorEmail: string | null;
  action: string;
  outcome: 'SUCCESS' | 'DENIED' | 'FAILED';
  requestId: string | null;
  summary: Record<string, unknown> | null;
  createdAt: string;
}

/** GET /admin/users/:id */
export interface AdminUserDetail extends AdminUser {
  /** users.row_version, sent back on edit (409 when someone saved in between). */
  version: number;
  counts: { cvs: number; applications: number; jobs: number; activeSessions: number };
  history: AuditItem[];
  moderation: { action: string; reason: string | null; createdAt: string; adminName: string | null }[];
}

export interface UserQuery {
  q?: string;
  role?: Role;
  status?: UserStatusFilter;
  createdFrom?: string;
  createdTo?: string;
  sort: UserSort;
  order: 'asc' | 'desc';
  page: number;
  size: 10 | 20 | 50;
}

export interface CreateUserInput { email: string; fullName: string; phone?: string; role: 'STUDENT' | 'ADMIN' }
export interface UpdateUserInput { id: string; fullName?: string; phone?: string; role?: Role; version: number }

export type UserAction = 'lock' | 'unlock' | 'approve' | 'restore' | 'password-reset' | 'delete';
export type BulkAction = 'LOCK' | 'UNLOCK' | 'DELETE' | 'RESTORE';

export interface BulkResult { action: BulkAction; total: number; succeeded: number; results: { id: string; ok: boolean; message?: string }[] }

export const ROLE_LABEL: Record<Role, string> = {
  STUDENT: 'Sinh viên',
  BUSINESS: 'Nhà tuyển dụng',
  ADMIN: 'Quản trị viên',
};

export const STATUS_LABEL: Record<UserStatusFilter, string> = {
  PENDING: 'Chờ duyệt', ACTIVE: 'Hoạt động', LOCKED: 'Đã khoá', DELETED: 'Đã xoá',
};
