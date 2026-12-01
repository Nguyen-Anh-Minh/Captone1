import { contentHash, isJobOpen, isSalaryRangeValid, needsUpdateEvent } from './job-rules';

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
});
