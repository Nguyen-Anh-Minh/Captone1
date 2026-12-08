import { contentHash, isJobOpen, isSalaryRangeValid, jobDeadline, needsUpdateEvent } from './job-rules';

const content = { title: 'Intern', description: 'D', requirements: 'R', skills: [{ skillId: 2, requirement: 'REQUIRED' }, { skillId: 1, requirement: 'PREFERRED' }] };

describe('job rules', () => {
  it('isJobOpen: only PUBLISHED and not expired', () => {
    const now = new Date('2026-10-29T00:00:00Z');
    expect(isJobOpen({ status: 'PUBLISHED', expiresAt: null }, now)).toBe(true);
    expect(isJobOpen({ status: 'PUBLISHED', expiresAt: new Date('2026-11-01') }, now)).toBe(true);
    expect(isJobOpen({ status: 'PUBLISHED', expiresAt: new Date('2026-10-01') }, now)).toBe(false);
    expect(isJobOpen({ status: 'PENDING', expiresAt: null }, now)).toBe(false);
    expect(isJobOpen({ status: 'CLOSED', expiresAt: null }, now)).toBe(false);
  });

  it('isSalaryRangeValid: min <= max when both are given', () => {
    expect(isSalaryRangeValid(100, 200)).toBe(true);
    expect(isSalaryRangeValid(200, 200)).toBe(true);
    expect(isSalaryRangeValid(300, 200)).toBe(false);
    expect(isSalaryRangeValid(undefined, 200)).toBe(true);
    expect(isSalaryRangeValid(300, null)).toBe(true);
  });

  it('contentHash ignores skill order but changes with content', () => {
    const reordered = { ...content, skills: [...content.skills].reverse() };
    expect(contentHash(reordered)).toBe(contentHash(content));
    expect(contentHash({ ...content, requirements: 'R2' })).not.toBe(contentHash(content));
    expect(contentHash({ ...content, skills: [{ skillId: 2, requirement: 'PREFERRED' }] })).not.toBe(contentHash(content));
  });

  it('contentHash changes with everything matching reads: minimum level, field, qualifications (ADR-06)', () => {
    const leveled = { ...content, skills: content.skills.map((s) => ({ ...s, minProficiency: 2 })) };
    expect(contentHash({ ...leveled, skills: leveled.skills.map((s) => ({ ...s, minProficiency: 3 })) }))
      .not.toBe(contentHash(leveled));
    expect(contentHash({ ...content, field: 'Y tế - Dược' })).not.toBe(contentHash({ ...content, field: 'Công nghệ thông tin' }));
    const lic = { kind: 'LICENSE', name: 'Chứng chỉ hành nghề', requirement: 'REQUIRED' };
    expect(contentHash({ ...content, qualifications: [lic] })).not.toBe(contentHash(content));
    expect(contentHash({ ...content, qualifications: [lic, { ...lic, kind: 'MAJOR', name: 'Y khoa' }] }))
      .toBe(contentHash({ ...content, qualifications: [{ ...lic, kind: 'MAJOR', name: 'Y khoa' }, lic] }));
  });

  it('needsUpdateEvent: only for a content change of a PUBLISHED job', () => {
    expect(needsUpdateEvent('PUBLISHED', 'a', 'b')).toBe(true);
    expect(needsUpdateEvent('PUBLISHED', 'a', 'a')).toBe(false);
    expect(needsUpdateEvent('PENDING', 'a', 'b')).toBe(false);
  });

  it('closes a job at the end of the chosen day in Vietnam (s43)', () => {
    const now = new Date('2026-12-08T05:00:00Z'); // 12:00 in Vietnam
    expect(jobDeadline('2026-12-10', now)).toEqual(new Date('2026-12-10T17:00:00Z')); // 11/12 00:00 Vietnam
    expect(jobDeadline('2026-12-08', now)).toEqual(new Date('2026-12-08T17:00:00Z')); // today is allowed
    expect(jobDeadline(undefined, now)).toEqual(new Date('2027-01-07T17:00:00Z'));    // default: 30 days
    expect(jobDeadline('2026-12-07', now)).toBe('Hạn nộp phải từ hôm nay trở đi.');
    expect(typeof jobDeadline('2028-01-01', now)).toBe('string');
    expect(typeof jobDeadline('abc', now)).toBe('string');
    // 23:30 on 08/12 in Vietnam is still 08/12 there although UTC already says 08/12 16:30
    expect(jobDeadline('2026-12-08', new Date('2026-12-08T16:30:00Z'))).toEqual(new Date('2026-12-08T17:00:00Z'));
    expect(isJobOpen({ status: 'PUBLISHED', expiresAt: jobDeadline('2026-12-10', now) as Date }, new Date('2026-12-10T16:59:00Z'))).toBe(true);
    expect(isJobOpen({ status: 'PUBLISHED', expiresAt: jobDeadline('2026-12-10', now) as Date }, new Date('2026-12-10T17:00:00Z'))).toBe(false);
  });
});
