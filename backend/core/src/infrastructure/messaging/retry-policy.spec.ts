import { nextRetry, retryQueueName } from './retry-policy';

describe('retry policy', () => {
  it('retries three times, then gives up', () => {
    expect([undefined, 0, 1, 2, 3].map(nextRetry)).toEqual([1, 1, 2, 3, null]);
  });

  it('treats a missing or broken header as the first failure', () => {
    expect(nextRetry('x')).toBe(1);
    expect(nextRetry(-4)).toBe(1);
  });

  it('names one TTL queue per delay', () => {
    expect(retryQueueName('core.cv-parsed', 1)).toBe('core.cv-parsed.retry.30s');
    expect(retryQueueName('core.cv-parsed', 3)).toBe('core.cv-parsed.retry.600s');
  });
});
