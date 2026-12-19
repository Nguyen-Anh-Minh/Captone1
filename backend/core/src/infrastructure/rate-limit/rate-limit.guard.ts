import { CanActivate, ExecutionContext, HttpException, HttpStatus, Inject, Injectable, SetMetadata, UseGuards, applyDecorators } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { COUNTER_STORE, type CounterStore } from './counter-store';

export interface RateLimitRule {
  /** Name of the limit; part of the counter key, so two routes never share a counter by accident. */
  name: string;
  /** Requests allowed per window. */
  limit: number;
  windowMs: number;
  /** Who is counted: the client IP (public routes such as register) or the signed-in user (e.g. CV upload). */
  by: 'ip' | 'user';
}

const RATE_LIMIT = 'rate-limit:rule';

/**
 * Route-level rate limit (audit item 6): over the limit the request is refused with 429 and a Retry-After header,
 * before the controller runs. Counters come from COUNTER_STORE (Redis when REDIS_URL is set).
 */
export const RateLimit = (rule: RateLimitRule) => applyDecorators(SetMetadata(RATE_LIMIT, rule), UseGuards(RateLimitGuard));

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, @Inject(COUNTER_STORE) private readonly store: CounterStore) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const rule = this.reflector.get<RateLimitRule | undefined>(RATE_LIMIT, ctx.getHandler());
    if (!rule) return true;
    const req = ctx.switchToHttp().getRequest<Request & { user?: { id?: string } }>();
    const who = rule.by === 'user' ? req.user?.id : req.ip;
    if (!who) return true; // nothing to count by (no user on a public route): the route's own checks still apply
    const key = `${rule.name}:${rule.by}:${who}`;
    const count = await this.store.hit(key, rule.windowMs);
    if (count <= rule.limit) return true;
    const { resetInMs } = await this.store.peek(key);
    const seconds = Math.max(1, Math.ceil(resetInMs / 1000));
    ctx.switchToHttp().getResponse<Response>().setHeader('Retry-After', String(seconds));
    throw new HttpException(
      `Bạn thao tác quá nhiều lần. Thử lại sau ${Math.ceil(seconds / 60)} phút.`,
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
