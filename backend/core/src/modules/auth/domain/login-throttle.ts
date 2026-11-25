/**
 * Brute-force protection for sign-in (audit S1), in memory: no new dependency, no schema change.
 * After MAX_FAILURES wrong passwords within WINDOW_MS for the same email (from any IP) or the same IP (any email),
 * sign-in is refused until the window ends. A successful sign-in clears that email's counter.
 * Limitation: counters live in one Core process; several Core instances would each count separately.
 */
export const MAX_FAILURES_PER_EMAIL = 5;
export const MAX_FAILURES_PER_IP = 30;
export const WINDOW_MS = 15 * 60_000;

interface Counter { count: number; since: number }

export class LoginThrottle {
  private readonly counters = new Map<string, Counter>();

  constructor(private readonly now: () => number = Date.now) {}

  /** Milliseconds until sign-in is allowed again, or 0 when allowed now. */
  retryAfterMs(email: string, ip: string): number {
    return Math.max(this.wait(`e:${email}`, MAX_FAILURES_PER_EMAIL), this.wait(`i:${ip}`, MAX_FAILURES_PER_IP));
  }

  recordFailure(email: string, ip: string): void {
    this.bump(`e:${email}`);
    if (ip) this.bump(`i:${ip}`);
    if (this.counters.size > 50_000) this.prune();
  }

  recordSuccess(email: string): void {
    this.counters.delete(`e:${email}`);
  }

  private wait(key: string, max: number): number {
    const c = this.counters.get(key);
    if (!c) return 0;
    const left = c.since + WINDOW_MS - this.now();
    if (left <= 0) { this.counters.delete(key); return 0; }
    return c.count >= max ? left : 0;
  }

  private bump(key: string) {
    const c = this.counters.get(key);
    if (!c || c.since + WINDOW_MS <= this.now()) this.counters.set(key, { count: 1, since: this.now() });
    else c.count++;
  }

  private prune() {
    for (const [key, c] of this.counters) if (c.since + WINDOW_MS <= this.now()) this.counters.delete(key);
  }
}
