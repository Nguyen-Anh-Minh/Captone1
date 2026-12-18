import { TalentService } from './talent.service';

describe('TalentService.rankApplicants (AI xếp hạng ứng viên)', () => {
  const pool = [
    { id: 'a1', studentId: 's1', cvVersionId: 'v1', status: 'SUBMITTED', appliedAt: new Date(), fullName: 'An', email: 'a@x', allowedTransitions: ['UNDER_REVIEW', 'REJECTED'] },
    { id: 'a2', studentId: 's2', cvVersionId: 'v2', status: 'UNDER_REVIEW', appliedAt: new Date(), fullName: 'Bình', email: 'b@x', allowedTransitions: [] },
    { id: 'a3', studentId: 's3', cvVersionId: 'v3', status: 'SUBMITTED', appliedAt: new Date(), fullName: 'Chi', email: 'c@x', allowedTransitions: [] },
  ];
  const make = (results: unknown[], insufficientData: unknown[] = []) => {
    const ai = { post: jest.fn().mockResolvedValue({ results, insufficientData }) };
    const applications = { rankingPool: jest.fn().mockResolvedValue(pool), fillMissingMatchScores: jest.fn().mockResolvedValue(0) };
    const svc = new TalentService({} as never, {} as never, {} as never, applications as never, {} as never, {} as never, ai as never);
    return { svc, ai, applications };
  };
  const res = (ref: string, okf: number, extra = {}) => ({ ref, okfScore: okf, displayScore: Math.round(okf * 100), confidence: 0.8,
    matchedSkills: ['React'], missingSkills: [], okfVersion: 'okf-2', factors: [], ...extra });

  it('sends the CV each applicant applied with and keeps the AI order', async () => {
    const { svc, ai } = make([res('a2', 0.8), res('a1', 0.5)]);
    const out = await svc.rankApplicants('hr1', 'j1');
    expect(ai.post).toHaveBeenCalledWith('/internal/ai/talent', expect.objectContaining({
      jobId: 'j1', candidates: [{ ref: 'a1', cvVersionId: 'v1' }, { ref: 'a2', cvVersionId: 'v2' }, { ref: 'a3', cvVersionId: 'v3' }],
    }), expect.any(Number));
    expect(out.items.map((i) => [i.applicationId, i.score, i.fullName])).toEqual([['a2', 80, 'Bình'], ['a1', 50, 'An']]);
  });

  it('never drops anyone: little evidence apart, unscored listed', async () => {
    const { svc } = make([res('a1', 0.5)], [res('a2', 0.1, { dataSufficiency: 'INSUFFICIENT' })]);
    const out = await svc.rankApplicants('hr1', 'j1');
    expect(out.insufficientData.map((i) => i.applicationId)).toEqual(['a2']);
    expect(out.unscored.map((i) => i.applicationId)).toEqual(['a3']);
  });

  it('stores the score only for ranked applicants, never for little-evidence or unscored ones (s49)', async () => {
    const { svc, applications } = make([res('a2', 0.79), res('a1', 0.5)], [res('a3', 0.1, { dataSufficiency: 'INSUFFICIENT' })]);
    await svc.rankApplicants('hr1', 'j1');
    expect(applications.fillMissingMatchScores).toHaveBeenCalledWith('j1', [{ applicationId: 'a2', score: 79 }, { applicationId: 'a1', score: 50 }]);
  });

  it('still returns the ranking when storing the scores fails (s49)', async () => {
    const { svc, applications } = make([res('a1', 0.5)]);
    applications.fillMissingMatchScores.mockRejectedValueOnce(new Error('db down'));
    const out = await svc.rankApplicants('hr1', 'j1');
    expect(out.items.map((i) => i.applicationId)).toEqual(['a1']);
  });
});

describe('TalentService.keywordSearch', () => {
  it('groups anonymous opted-in candidates and queues an unknown term for Admin', async () => {
    const pool = [{ studentId: 's1', cvVersionId: 'v1' }, { studentId: 's2', cvVersionId: 'v2' }];
    let sent: { candidates: { ref: string }[] } | null = null;
    const ai = {
      post: jest.fn(async (_p: string, body: { candidates: { ref: string }[] }) => {
        sent = body;
        return {
          recognised: false, resolved: { skills: [], nodes: [] },
          groups: { DIRECT: [{ ref: body.candidates[0].ref, matched: ['X'], related: [], transferable: [] }, { ref: 'forged', matched: [], related: [], transferable: [] }], RELATED: [], TRANSFERABLE: [], INSUFFICIENT: [] },
        };
      }),
    };
    const knowledge = { recordUnknownTerms: jest.fn().mockResolvedValue(1) };
    const profiles = { discoverable: jest.fn().mockResolvedValue(pool) };
    const svc = new TalentService({} as never, {} as never, profiles as never, {} as never, {} as never, {} as never, ai as never, knowledge as never);
    const out = await svc.keywordSearch('hr1', '  Nông nghiệp  ');
    expect(sent!.candidates).toHaveLength(2);
    expect(JSON.stringify(sent)).not.toContain('s1');
    expect(out.groups.DIRECT).toHaveLength(1);
    expect(out.groups.DIRECT[0]).toMatchObject({ matched: ['X'] });
    expect(out.groups.DIRECT[0].alias).toBeTruthy();
    expect(knowledge.recordUnknownTerms).toHaveBeenCalledWith(['Nông nghiệp'], 'HR_SEARCH', 'Tìm ứng viên');
  });
});
