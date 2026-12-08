/**
 * Rate limit for the public e-mail endpoints (forgot-password, resend-verification) — audit F-10 / SR-01.
 * In memory, like LoginThrottle: at most MAX_PER_EMAIL requests per address and MAX_PER_IP per client IP within
 * WINDOW_MS. Over the limit the request is dropped silently, so the endpoint still answers 204 and does not reveal
 * whether an account exists. Limitation: counters live in one Core process.
 */
export const MAX_PER_EMAIL = 3;
export const MAX_PER_IP = 10;
export const WINDOW_MS = 15 * 60_000;

interface Counter { count: number; since: number }

export class EmailRequestThrottle {
  private readonly counters = new Map<string, Counter>();

  constructor(private readonly now: () => number = Date.now) {}

  /** Records the request and returns true when it may send mail. */
  allow(email: string, ip = ''): boolean {
    const byEmail = this.hit(`e:${email}`);
    const byIp = ip ? this.hit(`i:${ip}`) : 0;
    if (this.counters.size > 50_000) this.prune();
    return byEmail <= MAX_PER_EMAIL && byIp <= MAX_PER_IP;
  }

  private hit(key: string): number {
    const c = this.counters.get(key);
    if (!c || c.since + WINDOW_MS <= this.now()) { this.counters.set(key, { count: 1, since: this.now() }); return 1; }
    c.count++;
    return c.count;
  }

  private prune() {
    for (const [key, c] of this.counters) if (c.since + WINDOW_MS <= this.now()) this.counters.delete(key);
  }
}
