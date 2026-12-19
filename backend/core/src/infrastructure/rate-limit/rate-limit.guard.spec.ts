import { ExecutionContext, HttpException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { MemoryCounterStore } from './counter-store';
import { RateLimitGuard, type RateLimitRule } from './rate-limit.guard';

describe('RateLimitGuard (audit item 6)', () => {
  const rule: RateLimitRule = { name: 'register', limit: 2, windowMs: 60_000, by: 'ip' };
  const ctx = (req: object, setHeader = jest.fn()) => ({
    getHandler: () => undefined,
    switchToHttp: () => ({ getRequest: () => req, getResponse: () => ({ setHeader }) }),
  }) as unknown as ExecutionContext;
  const guard = (r: RateLimitRule | undefined = rule) =>
    new RateLimitGuard({ get: () => r } as unknown as Reflector, new MemoryCounterStore(() => 0));

  it('lets the first requests through, then refuses with 429 and Retry-After', async () => {
    const g = guard();
    const setHeader = jest.fn();
    await expect(g.canActivate(ctx({ ip: '1.2.3.4' }))).resolves.toBe(true);
    await expect(g.canActivate(ctx({ ip: '1.2.3.4' }))).resolves.toBe(true);
    const refused = g.canActivate(ctx({ ip: '1.2.3.4' }, setHeader));
    await expect(refused).rejects.toBeInstanceOf(HttpException);
    await expect(refused).rejects.toMatchObject({ status: 429 });
    expect(setHeader).toHaveBeenCalledWith('Retry-After', '60');
    await expect(g.canActivate(ctx({ ip: '5.6.7.8' }))).resolves.toBe(true);
  });

  it('counts per signed-in user when by = user', async () => {
    const g = guard({ name: 'cv-upload', limit: 1, windowMs: 60_000, by: 'user' });
    await expect(g.canActivate(ctx({ ip: 'same', user: { id: 'u1' } }))).resolves.toBe(true);
    await expect(g.canActivate(ctx({ ip: 'same', user: { id: 'u2' } }))).resolves.toBe(true);
    await expect(g.canActivate(ctx({ ip: 'same', user: { id: 'u1' } }))).rejects.toMatchObject({ status: 429 });
  });

  it('a route without a rule is not limited', async () => {
    await expect(guard(undefined as unknown as RateLimitRule).canActivate(ctx({ ip: 'x' }))).resolves.toBe(true);
  });
});
