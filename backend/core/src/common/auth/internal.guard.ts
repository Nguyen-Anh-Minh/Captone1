import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';

/** Guard for /internal endpoints called by the AI Service. */
@Injectable()
export class InternalGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const token = ctx.switchToHttp().getRequest().headers['x-internal-token'];
    if (!token || token !== process.env.INTERNAL_SERVICE_TOKEN) throw new UnauthorizedException();
    return true;
  }
}
