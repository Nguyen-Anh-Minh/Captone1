import { GENERAL_GROUP, skillKnowledge } from './roadmap-knowledge';

describe('roadmap knowledge', () => {
  it('groups a skill under its specialization, keeps cross-industry skills general and counts real jobs only', () => {
    const k = skillKnowledge([1, 2], [
      { skillId: 1, industry: 'Kế toán - Tài chính', nodeName: 'Kế toán', nodeKind: 'DOMAIN', parentName: null },
      { skillId: 1, industry: 'Kế toán - Tài chính', nodeName: 'Kế toán thuế', nodeKind: 'SPECIALIZATION', parentName: 'Kế toán' },
      { skillId: 2, industry: null, nodeName: 'Kế toán tổng hợp', nodeKind: 'SPECIALIZATION', parentName: 'Kế toán' },
    ], [
      { skillId: 1, otherName: 'Accounting', relation: 'PREREQUISITE', direction: 'IN' },
      { skillId: 1, otherName: 'Kế toán tổng hợp', relation: 'SIMILAR', direction: 'OUT' },
      { skillId: 1, otherName: 'Phân tích', relation: 'PREREQUISITE', direction: 'OUT' },
    ], [
      { skillId: 1, jobId: 'j1', companyId: 'c1', requirement: 'REQUIRED' },
      { skillId: 1, jobId: 'j2', companyId: 'c1', requirement: 'PREFERRED' },
      { skillId: 1, jobId: 'j2', companyId: 'c1', requirement: 'PREFERRED' },
    ]);
    expect(k.get(1)).toEqual({
      industry: 'Kế toán - Tài chính', group: 'Kế toán thuế', domain: 'Kế toán', related: ['Kế toán tổng hợp'],
      prerequisites: ['Accounting'], jobCount: 2, companyCount: 1, requiredCount: 1, preferredCount: 1,
    });
    expect(k.get(2)).toMatchObject({ industry: null, group: GENERAL_GROUP, jobCount: 0 });
  });
});
