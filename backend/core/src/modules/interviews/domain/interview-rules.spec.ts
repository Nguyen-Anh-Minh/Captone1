import { canCancel, canComplete, canReschedule, isFutureSlot } from './interview-rules';

describe('interview rules', () => {
  const now = new Date('2026-11-05T10:00:00Z');
  it('only active interviews can be moved or cancelled', () => {
    expect(canReschedule('SCHEDULED')).toBe(true);
    expect(canReschedule('RESCHEDULED')).toBe(true);
    expect(canReschedule('DONE')).toBe(false);
    expect(canCancel('CANCELLED')).toBe(false);
  });
  it('complete only after the start time', () => {
    expect(canComplete({ status: 'SCHEDULED', scheduledAt: new Date('2026-11-05T09:00:00Z') }, now)).toBe(true);
    expect(canComplete({ status: 'SCHEDULED', scheduledAt: new Date('2026-11-05T11:00:00Z') }, now)).toBe(false);
    expect(canComplete({ status: 'CANCELLED', scheduledAt: new Date('2026-11-05T09:00:00Z') }, now)).toBe(false);
  });
  it('a slot must be strictly in the future', () => {
    expect(isFutureSlot(new Date('2026-11-05T10:00:01Z'), now)).toBe(true);
    expect(isFutureSlot(now, now)).toBe(false);
  });
});
