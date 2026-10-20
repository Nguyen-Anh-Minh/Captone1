import { canHrMove } from './status-machine';

describe('application status machine', () => {
  it('allows the normal pipeline', () => {
    expect(canHrMove('SUBMITTED', 'UNDER_REVIEW')).toBe(true);
    expect(canHrMove('UNDER_REVIEW', 'INTERVIEW')).toBe(true);
    expect(canHrMove('INTERVIEW', 'ACCEPTED')).toBe(true);
  });
  it('rejects moves out of final states and skipping review', () => {
    expect(canHrMove('ACCEPTED', 'REJECTED')).toBe(false);
    expect(canHrMove('WITHDRAWN', 'UNDER_REVIEW')).toBe(false);
    expect(canHrMove('SUBMITTED', 'ACCEPTED')).toBe(false);
  });
});
