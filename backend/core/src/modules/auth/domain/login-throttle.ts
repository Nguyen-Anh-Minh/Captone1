import { MemoryCounterStore, type CounterStore } from '../../../infrastructure/rate-limit/counter-store';

/**
 * Brute-force protection for sign-in (audit S1). After MAX_FAILURES wrong passwords within WINDOW_MS for the same
 * email (from any IP) or the same IP (any email), sign-in is refused until the window ends. A successful sign-in
 * clears that email's counter.
 * Counters live in the shared CounterStore: Redis when REDIS_URL is set, so every Core instance counts together
 * (audit item 7); in memory otherwise.
 */
export const MAX_FAILURES_PER_EMAIL = 5;
export const MAX_FAILURES_PER_IP = 30;
export const WINDOW_MS = 15 * 60_000;

export class LoginThrottle {
  constructor(private readonly store: CounterStore = new MemoryCounterStore()) {}

  /** Milliseconds until sign-in is allowed again, or 0 when allowed now. */
  async retryAfterMs(email: string, ip: string): Promise<number> {
    const [byEmail, byIp] = await Promise.all([
      this.wait(`login:e:${email}`, MAX_FAILURES_PER_EMAIL),
      ip ? this.wait(`login:i:${ip}`, MAX_FAILURES_PER_IP) : Promise.resolve(0),
    ]);
    return Math.max(byEmail, byIp);
  }

  async recordFailure(email: string, ip: string): Promise<void> {
    await Promise.all([
      this.store.hit(`login:e:${email}`, WINDOW_MS),
      ip ? this.store.hit(`login:i:${ip}`, WINDOW_MS) : Promise.resolve(0),
    ]);
  }

  async recordSuccess(email: string): Promise<void> {
    await this.store.reset(`login:e:${email}`);
  }

  private async wait(key: string, max: number): Promise<number> {
    const { count, resetInMs } = await this.store.peek(key);
    return count >= max ? resetInMs : 0;
  }
}
