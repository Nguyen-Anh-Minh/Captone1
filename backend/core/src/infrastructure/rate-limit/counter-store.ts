import { Logger } from '@nestjs/common';
import Redis from 'ioredis';

/**
 * Fixed-window counters shared by every rate limit (sign-in, e-mail requests, register, CV upload).
 * With REDIS_URL set, the counters live in Redis, so several Core instances count together; without it (unit tests,
 * a single dev process) they live in memory, as before. A Redis that is down never blocks a request: the call falls
 * back to the in-memory counters of this process and logs a warning (fail open, like the previous behaviour).
 */
export interface CounterStore {
  /** Adds one to `key` and returns the new count; the window starts at the first hit and lasts `windowMs`. */
  hit(key: string, windowMs: number): Promise<number>;
  /** Current count and milliseconds until the window ends (0 / 0 when nothing is counted). */
  peek(key: string): Promise<{ count: number; resetInMs: number }>;
  reset(key: string): Promise<void>;
}

export const COUNTER_STORE = Symbol('COUNTER_STORE');

interface Window { count: number; until: number }

export class MemoryCounterStore implements CounterStore {
  private readonly windows = new Map<string, Window>();

  constructor(private readonly now: () => number = Date.now) {}

  async hit(key: string, windowMs: number): Promise<number> {
    const t = this.now();
    const w = this.windows.get(key);
    if (!w || w.until <= t) {
      this.windows.set(key, { count: 1, until: t + windowMs });
      if (this.windows.size > 50_000) this.prune(t);
      return 1;
    }
    w.count++;
    return w.count;
  }

  async peek(key: string): Promise<{ count: number; resetInMs: number }> {
    const w = this.windows.get(key);
    const left = w ? w.until - this.now() : 0;
    if (!w || left <= 0) {
      if (w) this.windows.delete(key);
      return { count: 0, resetInMs: 0 };
    }
    return { count: w.count, resetInMs: left };
  }

  async reset(key: string): Promise<void> {
    this.windows.delete(key);
  }

  private prune(t: number) {
    for (const [key, w] of this.windows) if (w.until <= t) this.windows.delete(key);
  }
}

/** Minimal client surface used here (lets tests pass a fake without a Redis server). */
export type RedisLike = Pick<Redis, 'multi' | 'get' | 'pttl' | 'del'>;

export class RedisCounterStore implements CounterStore {
  private readonly log = new Logger(RedisCounterStore.name);
  private warned = 0;

  constructor(
    private readonly redis: RedisLike,
    private readonly fallback: CounterStore = new MemoryCounterStore(),
    private readonly prefix = 'sc:rl:',
  ) {}

  async hit(key: string, windowMs: number): Promise<number> {
    try {
      // INCR then set the expiry only when the key has none (first hit of the window): one round trip, atomic.
      const out = await this.redis.multi().incr(this.prefix + key).pexpire(this.prefix + key, windowMs, 'NX').exec();
      const count = Number(out?.[0]?.[1]);
      if (!Number.isFinite(count)) throw new Error('unexpected INCR reply');
      return count;
    } catch (e) {
      this.warn(e);
      return this.fallback.hit(key, windowMs);
    }
  }

  async peek(key: string): Promise<{ count: number; resetInMs: number }> {
    try {
      const [raw, ttl] = await Promise.all([this.redis.get(this.prefix + key), this.redis.pttl(this.prefix + key)]);
      const count = Number(raw ?? 0);
      return count > 0 && ttl > 0 ? { count, resetInMs: ttl } : { count: 0, resetInMs: 0 };
    } catch (e) {
      this.warn(e);
      return this.fallback.peek(key);
    }
  }

  async reset(key: string): Promise<void> {
    try {
      await this.redis.del(this.prefix + key);
    } catch (e) {
      this.warn(e);
    }
    await this.fallback.reset(key);
  }

  /** At most one warning a minute, so an outage does not flood the log. */
  private warn(e: unknown) {
    const now = Date.now();
    if (now - this.warned < 60_000) return;
    this.warned = now;
    this.log.warn(`Redis rate-limit counters unavailable, using in-memory counters: ${(e as Error).message}`);
  }
}

/** REDIS_URL set → Redis counters (shared by all Core instances); otherwise in-memory counters of this process. */
export function counterStoreFromEnv(env: NodeJS.ProcessEnv = process.env): CounterStore {
  const url = env.REDIS_URL?.trim();
  if (!url) return new MemoryCounterStore();
  // Commands issued while connecting wait in the offline queue; commandTimeout keeps a Redis outage from holding a
  // request: after 500 ms the call fails and RedisCounterStore falls back to the in-memory counters.
  const redis = new Redis(url, { maxRetriesPerRequest: 1, commandTimeout: 500 });
  redis.on('error', () => undefined); // reported through RedisCounterStore.warn on use
  return new RedisCounterStore(redis);
}
