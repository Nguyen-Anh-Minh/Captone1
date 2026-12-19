import { MemoryCounterStore, type CounterStore } from '../../../infrastructure/rate-limit/counter-store';

/**
 * Rate limit for the public e-mail endpoints (forgot-password, resend-verification, and the notice sent when someone
 * registers with an address that already has an account) — audit F-10 / SR-01. At most MAX_PER_EMAIL requests per
 * address and MAX_PER_IP per client IP within WINDOW_MS. Over the limit the request is dropped silently, so the
 * endpoint still answers the same way and does not reveal whether an account exists.
 * Counters live in the shared CounterStore (Redis when REDIS_URL is set, audit item 7).
 */
export const MAX_PER_EMAIL = 3;
export const MAX_PER_IP = 10;
export const WINDOW_MS = 15 * 60_000;

export class EmailRequestThrottle {
  constructor(private readonly store: CounterStore = new MemoryCounterStore()) {}

  /** Records the request and returns true when it may send mail. */
  async allow(email: string, ip = ''): Promise<boolean> {
    const [byEmail, byIp] = await Promise.all([
      this.store.hit(`mail:e:${email}`, WINDOW_MS),
      ip ? this.store.hit(`mail:i:${ip}`, WINDOW_MS) : Promise.resolve(0),
    ]);
    return byEmail <= MAX_PER_EMAIL && byIp <= MAX_PER_IP;
  }
}
