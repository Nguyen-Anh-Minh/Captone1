import { MemoryCounterStore } from '../../../infrastructure/rate-limit/counter-store';
import { EmailRequestThrottle, MAX_PER_EMAIL, MAX_PER_IP, WINDOW_MS } from './email-throttle';

describe('EmailRequestThrottle (F-10)', () => {
  it('allows MAX_PER_EMAIL requests per address, then drops the rest in the window', async () => {
    const t = new EmailRequestThrottle(new MemoryCounterStore(() => 1_000));
    for (let i = 0; i < MAX_PER_EMAIL; i++) expect(await t.allow('a@x.vn', `ip${i}`)).toBe(true);
    expect(await t.allow('a@x.vn', 'ip-other')).toBe(false);
    expect(await t.allow('b@x.vn', 'ip-other')).toBe(true);
  });

  it('limits one IP across many addresses', async () => {
    const t = new EmailRequestThrottle(new MemoryCounterStore(() => 1_000));
    for (let i = 0; i < MAX_PER_IP; i++) expect(await t.allow(`u${i}@x.vn`, '1.2.3.4')).toBe(true);
    expect(await t.allow('new@x.vn', '1.2.3.4')).toBe(false);
  });

  it('opens again after the window', async () => {
    let now = 0;
    const t = new EmailRequestThrottle(new MemoryCounterStore(() => now));
    for (let i = 0; i <= MAX_PER_EMAIL; i++) await t.allow('a@x.vn');
    expect(await t.allow('a@x.vn')).toBe(false);
    now = WINDOW_MS + 1;
    expect(await t.allow('a@x.vn')).toBe(true);
  });
});
