import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AccountStateService } from '../../modules/auth/account-state.service';
import { RoleCode } from '../../modules/users/entities/user.entity';
import { AuthUser, IS_PUBLIC, ROLES } from './decorators';

/**
 * Global guard: verifies the access JWT, checks that the account is still active with the same role (lock, soft delete
 * and role change take effect on the next request), then checks @Roles. Rejects before business logic.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
    private readonly accounts: AccountStateService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const req = ctx.switchToHttp().getRequest();
    const header: string | undefined = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException('Missing access token');
    try {
      const payload = this.jwt.verify<{ sub: string; role: RoleCode }>(header.slice(7), {
        secret: process.env.JWT_ACCESS_SECRET,
      });
      req.user = { id: payload.sub, role: payload.role } as AuthUser;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
    if (!(await this.accounts.allows(req.user.id, req.user.role))) {
      throw new UnauthorizedException('Phiên đăng nhập không còn hiệu lực. Vui lòng đăng nhập lại.');
    }

    const roles = this.reflector.getAllAndOverride<RoleCode[]>(ROLES, targets);
    if (roles?.length && !roles.includes(req.user.role)) throw new ForbiddenException('Wrong role');
    return true;
  }
}
