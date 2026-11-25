import { LoginThrottle, MAX_FAILURES_PER_EMAIL, MAX_FAILURES_PER_IP, WINDOW_MS } from './login-throttle';

describe('LoginThrottle', () => {
  let t = 0;
  const throttle = () => new LoginThrottle(() => t);
  beforeEach(() => { t = 1_000_000; });

  it('blocks an email after too many wrong passwords, then allows it after the window', () => {
    const th = throttle();
    for (let i = 0; i < MAX_FAILURES_PER_EMAIL - 1; i++) th.recordFailure('a@x.vn', `ip${i}`);
    expect(th.retryAfterMs('a@x.vn', 'ip9')).toBe(0);
    th.recordFailure('a@x.vn', 'ip9');
    expect(th.retryAfterMs('a@x.vn', 'other-ip')).toBeGreaterThan(0);
    t += WINDOW_MS;
    expect(th.retryAfterMs('a@x.vn', 'other-ip')).toBe(0);
  });

  it('a successful sign-in clears the email counter', () => {
    const th = throttle();
    for (let i = 0; i < MAX_FAILURES_PER_EMAIL - 1; i++) th.recordFailure('a@x.vn', 'ip');
    th.recordSuccess('a@x.vn');
    th.recordFailure('a@x.vn', 'ip');
    expect(th.retryAfterMs('a@x.vn', 'ip')).toBe(0);
  });

  it('blocks an IP that tries many different emails', () => {
    const th = throttle();
    for (let i = 0; i < MAX_FAILURES_PER_IP; i++) th.recordFailure(`u${i}@x.vn`, '1.2.3.4');
    expect(th.retryAfterMs('new@x.vn', '1.2.3.4')).toBeGreaterThan(0);
    expect(th.retryAfterMs('new@x.vn', '5.6.7.8')).toBe(0);
  });
});
