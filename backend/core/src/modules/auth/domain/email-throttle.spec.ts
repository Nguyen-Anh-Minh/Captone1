import { EmailRequestThrottle, MAX_PER_EMAIL, MAX_PER_IP, WINDOW_MS } from './email-throttle';

describe('EmailRequestThrottle (F-10)', () => {
  it('allows MAX_PER_EMAIL requests per address, then drops the rest in the window', () => {
    const t = new EmailRequestThrottle(() => 1_000);
    for (let i = 0; i < MAX_PER_EMAIL; i++) expect(t.allow('a@x.vn', `ip${i}`)).toBe(true);
    expect(t.allow('a@x.vn', 'ip-other')).toBe(false);
    expect(t.allow('b@x.vn', 'ip-other')).toBe(true);
  });

  it('limits one IP across many addresses', () => {
    const t = new EmailRequestThrottle(() => 1_000);
    for (let i = 0; i < MAX_PER_IP; i++) expect(t.allow(`u${i}@x.vn`, '1.2.3.4')).toBe(true);
    expect(t.allow('new@x.vn', '1.2.3.4')).toBe(false);
  });

  it('opens again after the window', () => {
    let now = 0;
    const t = new EmailRequestThrottle(() => now);
    for (let i = 0; i <= MAX_PER_EMAIL; i++) t.allow('a@x.vn');
    expect(t.allow('a@x.vn')).toBe(false);
    now = WINDOW_MS + 1;
    expect(t.allow('a@x.vn')).toBe(true);
  });
});
