import { normalizeQualifications } from './qualifications';

describe('job qualifications', () => {
  it('trims, de-duplicates case-insensitively and keeps the order', () => {
    expect(normalizeQualifications([
      { kind: 'LICENSE', name: '  Chứng chỉ   hành nghề khám bệnh ', requirement: 'REQUIRED' },
      { kind: 'LICENSE', name: 'chứng chỉ hành nghề khám bệnh', requirement: 'PREFERRED' },
      { kind: 'MAJOR', name: 'Y đa khoa', requirement: 'REQUIRED' },
    ])).toEqual([
      { kind: 'LICENSE', name: 'Chứng chỉ hành nghề khám bệnh', requirement: 'REQUIRED' },
      { kind: 'MAJOR', name: 'Y đa khoa', requirement: 'REQUIRED' },
    ]);
  });

  it('accepts only a known degree level, and only one degree', () => {
    expect(normalizeQualifications([{ kind: 'DEGREE', name: 'BACHELOR', requirement: 'REQUIRED' }])).toHaveLength(1);
    expect(typeof normalizeQualifications([{ kind: 'DEGREE', name: 'Đại học', requirement: 'REQUIRED' }])).toBe('string');
    expect(typeof normalizeQualifications([
      { kind: 'DEGREE', name: 'BACHELOR', requirement: 'REQUIRED' },
      { kind: 'DEGREE', name: 'MASTER', requirement: 'PREFERRED' },
    ])).toBe('string');
  });

  it('rejects too short names and treats undefined/empty as no requirement', () => {
    expect(typeof normalizeQualifications([{ kind: 'CERTIFICATION', name: ' x ', requirement: 'REQUIRED' }])).toBe('string');
    expect(normalizeQualifications(undefined)).toEqual([]);
    expect(normalizeQualifications([])).toEqual([]);
  });
});
