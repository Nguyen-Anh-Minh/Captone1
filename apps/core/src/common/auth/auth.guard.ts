import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { RoleCode } from '../../modules/users/entities/user.entity';
import { AuthUser, IS_PUBLIC, ROLES } from './decorators';

/** Global guard: verifies the access JWT, then checks @Roles. Rejects before business logic. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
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

    const roles = this.reflector.getAllAndOverride<RoleCode[]>(ROLES, targets);
    if (roles?.length && !roles.includes(req.user.role)) throw new ForbiddenException('Wrong role');
    return true;
  }
}
