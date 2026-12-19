import { MemoryCounterStore } from '../../../infrastructure/rate-limit/counter-store';
import { LoginThrottle, MAX_FAILURES_PER_EMAIL, MAX_FAILURES_PER_IP, WINDOW_MS } from './login-throttle';

describe('LoginThrottle', () => {
  let t = 0;
  const throttle = () => new LoginThrottle(new MemoryCounterStore(() => t));
  beforeEach(() => { t = 1_000_000; });

  it('blocks an email after too many wrong passwords, then allows it after the window', async () => {
    const th = throttle();
    for (let i = 0; i < MAX_FAILURES_PER_EMAIL - 1; i++) await th.recordFailure('a@x.vn', `ip${i}`);
    expect(await th.retryAfterMs('a@x.vn', 'ip9')).toBe(0);
    await th.recordFailure('a@x.vn', 'ip9');
    expect(await th.retryAfterMs('a@x.vn', 'other-ip')).toBeGreaterThan(0);
    t += WINDOW_MS;
    expect(await th.retryAfterMs('a@x.vn', 'other-ip')).toBe(0);
  });

  it('a successful sign-in clears the email counter', async () => {
    const th = throttle();
    for (let i = 0; i < MAX_FAILURES_PER_EMAIL - 1; i++) await th.recordFailure('a@x.vn', 'ip');
    await th.recordSuccess('a@x.vn');
    await th.recordFailure('a@x.vn', 'ip');
    expect(await th.retryAfterMs('a@x.vn', 'ip')).toBe(0);
  });

  it('blocks an IP that tries many different emails', async () => {
    const th = throttle();
    for (let i = 0; i < MAX_FAILURES_PER_IP; i++) await th.recordFailure(`u${i}@x.vn`, '1.2.3.4');
    expect(await th.retryAfterMs('new@x.vn', '1.2.3.4')).toBeGreaterThan(0);
    expect(await th.retryAfterMs('new@x.vn', '5.6.7.8')).toBe(0);
  });

  it('two throttles over the same store count together (several Core instances on one Redis)', async () => {
    const store = new MemoryCounterStore(() => t);
    const a = new LoginThrottle(store);
    const b = new LoginThrottle(store);
    for (let i = 0; i < MAX_FAILURES_PER_EMAIL; i++) await (i % 2 ? a : b).recordFailure('a@x.vn', `ip${i}`);
    expect(await a.retryAfterMs('a@x.vn', 'ip')).toBeGreaterThan(0);
    expect(await b.retryAfterMs('a@x.vn', 'ip')).toBeGreaterThan(0);
  });
});
