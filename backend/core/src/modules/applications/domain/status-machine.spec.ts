import { allowedHrTransitions, cancelsInterviews, canHrMove, canScheduleInterview, canWithdraw } from './status-machine';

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
  it('students withdraw only before the interview stage', () => {
    expect(canWithdraw('SUBMITTED')).toBe(true);
    expect(canWithdraw('UNDER_REVIEW')).toBe(true);
    expect(canWithdraw('INTERVIEW')).toBe(false);
  });
  it('exposes allowed transitions as a copy (callers cannot mutate the machine)', () => {
    const next = allowedHrTransitions('SUBMITTED');
    next.push('ACCEPTED');
    expect(allowedHrTransitions('SUBMITTED')).toEqual(['UNDER_REVIEW', 'REJECTED']);
    expect(allowedHrTransitions('REJECTED')).toEqual([]);
  });
  it('interviews: scheduled only in INTERVIEW, cancelled by every final status', () => {
    expect(canScheduleInterview('INTERVIEW')).toBe(true);
    expect(canScheduleInterview('UNDER_REVIEW')).toBe(false);
    expect(['ACCEPTED', 'REJECTED', 'WITHDRAWN'].every((s) => cancelsInterviews(s as 'ACCEPTED'))).toBe(true);
    expect(cancelsInterviews('INTERVIEW')).toBe(false);
  });
});
