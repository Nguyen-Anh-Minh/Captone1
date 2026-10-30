import { ExecutionContext, SetMetadata, createParamDecorator } from '@nestjs/common';
import { RoleCode } from '../../modules/users/entities/user.entity';

export interface AuthUser { id: string; role: RoleCode; }

export const IS_PUBLIC = 'isPublic';
/** Endpoint reachable without a token. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
export const ROLES = 'roles';
/** Restrict endpoint to the given roles (SYS-07). */
export const Roles = (...roles: RoleCode[]) => SetMetadata(ROLES, roles);

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): AuthUser => ctx.switchToHttp().getRequest().user,
);
