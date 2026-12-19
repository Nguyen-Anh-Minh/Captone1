import { MemoryCounterStore, RedisCounterStore, type RedisLike } from './counter-store';

/** In-memory stand-in for the few Redis commands used (INCR, PEXPIRE NX, GET, PTTL, DEL). */
function fakeRedis(now: () => number, fail = { on: false }) {
  const data = new Map<string, { n: number; until: number | null }>();
  const live = (k: string) => {
    const v = data.get(k);
    if (v && v.until !== null && v.until <= now()) { data.delete(k); return undefined; }
    return v;
  };
  const guard = () => { if (fail.on) throw new Error('ECONNREFUSED'); };
  const redis = {
    multi() {
      const ops: (() => [null, unknown])[] = [];
      const chain = {
        incr(k: string) { ops.push(() => { const v = live(k) ?? { n: 0, until: null }; v.n++; data.set(k, v); return [null, v.n]; }); return chain; },
        pexpire(k: string, ms: number, _nx: 'NX') { ops.push(() => { const v = live(k); if (v && v.until === null) v.until = now() + ms; return [null, 1]; }); return chain; },
        async exec() { guard(); return ops.map((f) => f()); },
      };
      return chain;
    },
    async get(k: string) { guard(); const v = live(k); return v ? String(v.n) : null; },
    async pttl(k: string) { guard(); const v = live(k); return v?.until ? v.until - now() : -2; },
    async del(k: string) { guard(); data.delete(k); return 1; },
  };
  return redis as unknown as RedisLike;
}

describe('RedisCounterStore (audit item 7)', () => {
  let t = 0;
  beforeEach(() => { t = 1_000; });

  it('counts in a fixed window that starts at the first hit', async () => {
    const store = new RedisCounterStore(fakeRedis(() => t));
    expect(await store.hit('k', 1_000)).toBe(1);
    t += 500;
    expect(await store.hit('k', 1_000)).toBe(2);
    expect(await store.peek('k')).toEqual({ count: 2, resetInMs: 500 });
    t += 501;
    expect(await store.peek('k')).toEqual({ count: 0, resetInMs: 0 });
    expect(await store.hit('k', 1_000)).toBe(1);
  });

  it('two Core instances on the same Redis share one counter', async () => {
    const redis = fakeRedis(() => t);
    const a = new RedisCounterStore(redis);
    const b = new RedisCounterStore(redis);
    await a.hit('k', 60_000);
    await b.hit('k', 60_000);
    expect(await a.hit('k', 60_000)).toBe(3);
  });

  it('falls back to in-memory counters when Redis is down (never blocks a request)', async () => {
    const fail = { on: true };
    const store = new RedisCounterStore(fakeRedis(() => t, fail), new MemoryCounterStore(() => t));
    expect(await store.hit('k', 1_000)).toBe(1);
    expect(await store.hit('k', 1_000)).toBe(2);
    expect((await store.peek('k')).count).toBe(2);
    await store.reset('k');
    expect((await store.peek('k')).count).toBe(0);
  });
});
