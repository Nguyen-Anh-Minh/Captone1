export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  fullName: string;
  role: 'STUDENT' | 'BUSINESS';
}

/** GET /auth/me (UsersService.findSummary on Core). */
export interface CurrentUser {
  id: string;
  email: string;
  fullName: string;
  roleId: number;
  status: 'PENDING' | 'ACTIVE' | 'LOCKED';
}
