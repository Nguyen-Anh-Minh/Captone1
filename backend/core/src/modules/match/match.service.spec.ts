import { AiClient } from '../../infrastructure/ai-client/ai-client.service';
import { CvsService } from '../cvs/cvs.service';
import { JobsService } from '../jobs/jobs.service';
import { ProfileService } from '../profile/profile.service';
import { MatchService, RECOMMEND_TTL_MS } from './match.service';

describe('MatchService.recommended', () => {
  const make = (cvSourceVersionId: string | null, sectors: string[] = ['Công nghệ thông tin']) => {
    const ai = { post: jest.fn().mockResolvedValue({ results: [
      { jobId: 'j1', displayScore: 82, okfScore: 0.82, confidence: 0.6, matchedSkills: ['React'], missingSkills: [], okfVersion: 'okf' },
      { jobId: 'gone', displayScore: 70, okfScore: 0.7, confidence: 0.6, matchedSkills: [], missingSkills: [], okfVersion: 'okf' },
    ], adjacent: [
      { jobId: 'j1', displayScore: 5, okfScore: 0.05, confidence: 0.4, matchedSkills: ['Git', 'REST API'], missingSkills: ['iOS'],
        okfVersion: 'okf', sharedDomains: ['Mobile Development'], missingRequired: ['iOS'] },
      { jobId: 'gone', displayScore: 5, okfScore: 0.05, confidence: 0.4, matchedSkills: [], missingSkills: [], okfVersion: 'okf',
        sharedDomains: [], missingRequired: [] },
    ] }) };
    const jobs = {
      findPublicSummaries: jest.fn().mockResolvedValue(new Map([['j1', { id: 'j1', title: 'FE', companyName: 'Co', status: 'PUBLISHED', location: 'Hà Nội', isRemote: false, field: 'Công nghệ thông tin' }]])),
      studentSectors: jest.fn().mockResolvedValue({ sectors, source: sectors.length ? 'CV' : null }),
    };
    const profiles = { get: jest.fn().mockResolvedValue({ cvSourceVersionId, field: 'Công nghệ thông tin' }) };
    const cvs = { latestParsedVersionId: jest.fn().mockResolvedValue(null) };
    const skills = { findActiveMany: jest.fn(async (ids: number[]) => ids.filter((i) => i < 100).map((id) => ({ id, canonicalName: `Skill ${id}`, sector: 'S' }))) };
    const svc = new MatchService(ai as unknown as AiClient, cvs as unknown as CvsService, {} as never, jobs as unknown as JobsService,
      profiles as unknown as ProfileService, skills as never);
    return { svc, ai, jobs, skills };
  };

  it('ranks open jobs for the current CV and drops jobs that no longer exist', async () => {
    const { svc, ai } = make('v1');
    const out = await svc.recommended('s1');
    expect(ai.post).toHaveBeenCalledWith('/internal/ai/recommend',
      { cvVersionId: 'v1', limit: 10, sectors: ['Công nghệ thông tin'] }, 30_000);
    expect(out.items).toHaveLength(1);
    expect(out.items[0]).toMatchObject({ score: 82, job: { title: 'FE' } });
    // Preference fit is a separate label: the profile has a field and no location; the OKF score is untouched.
    expect(out.items[0].preferenceFit).toEqual({ location: 'UNKNOWN', field: 'MATCH', salary: 'UNKNOWN', wanted: { location: null, field: 'Công nghệ thông tin', salaryMin: null } });
  });

  it('shares one AI recommendation per CV version for the TTL; concurrent calls wait for one computation', async () => {
    const { svc, ai } = make('v1');
    let t = 1_000;
    svc.now = () => t;
    await Promise.all([svc.recommended('s1'), svc.recommended('s1'), svc.recommended('s1')]);
    expect(ai.post).toHaveBeenCalledTimes(1);
    t += RECOMMEND_TTL_MS - 1;
    await svc.recommended('s1');
    expect(ai.post).toHaveBeenCalledTimes(1);
    t += 2;
    await svc.recommended('s1');
    expect(ai.post).toHaveBeenCalledTimes(2);
  });

  it('does not keep a failed AI recommendation', async () => {
    const { svc, ai } = make('v1');
    ai.post.mockRejectedValueOnce(new Error('AI timeout'));
    await expect(svc.recommended('s1')).rejects.toThrow('AI timeout');
    await svc.recommended('s1');
    expect(ai.post).toHaveBeenCalledTimes(2);
  });

  it('passes same-domain jobs through with their own score and what is missing', async () => {
    const { svc } = make('v1');
    const out = await svc.recommended('s1');
    expect(out.adjacent).toHaveLength(1);
    expect(out.adjacent[0]).toMatchObject({ score: 5, sharedDomains: ['Mobile Development'], missingRequired: ['iOS'] });
  });

  it('asks for a CV when the student has none analysed', async () => {
    const { svc, ai } = make(null);
    expect(await svc.recommended('s1')).toEqual({ cvVersionId: null, items: [], adjacent: [], sectors: [], sectorSource: null });
    expect(ai.post).not.toHaveBeenCalled();
  });

  it('keeps a doctor CV inside its own sector (ADR-0008)', async () => {
    const { svc, ai, jobs } = make('v1', ['Y tế - Dược']);
    const out = await svc.recommended('s1');
    expect(jobs.studentSectors).toHaveBeenCalledWith('v1', 'Công nghệ thông tin');
    expect(ai.post.mock.calls[0][1]).toMatchObject({ sectors: ['Y tế - Dược'] });
    expect(out).toMatchObject({ sectors: ['Y tế - Dược'], sectorSource: 'CV' });
  });

  it('recommends nothing when the CV shows no sector (never jobs of a random sector)', async () => {
    const { svc, ai } = make('v1', []);
    expect(await svc.recommended('s1')).toEqual({ cvVersionId: 'v1', items: [], adjacent: [], sectors: [], sectorSource: null });
    expect(ai.post).not.toHaveBeenCalled();
  });

  describe('simulate (Career What-If)', () => {
    it('sends the current CV, the job and the dictionary names of the chosen skills; labels the answer hypothetical', async () => {
      const { svc, ai } = make('v1');
      ai.post.mockResolvedValueOnce({ status: 'SUCCESS', hypothetical: true });
      const out = await svc.simulate('s1', 'j1', [3, 3, 7]);
      expect(ai.post).toHaveBeenCalledWith('/internal/ai/simulate',
        { cvVersionId: 'v1', jobId: 'j1', addSkills: [{ name: 'Skill 3', sector: 'S' }, { name: 'Skill 7', sector: 'S' }] }, 20_000);
      expect(out).toMatchObject({ hypothetical: true, label: expect.stringContaining('giả định') });
    });

    it('refuses unknown skills, more than 10 skills and a job that is not open', async () => {
      const { svc, ai } = make('v1');
      await expect(svc.simulate('s1', 'j1', [500])).rejects.toThrow('không tồn tại');
      await expect(svc.simulate('s1', 'j1', Array.from({ length: 11 }, (_, i) => i + 1))).rejects.toThrow('10');
      await expect(svc.simulate('s1', 'missing', [1])).rejects.toThrow('đang mở');
      expect(ai.post).not.toHaveBeenCalled();
    });

    it('answers NO_CV without calling the AI when the student has no analysed CV', async () => {
      const { svc, ai } = make(null);
      expect(await svc.simulate('s1', 'j1', [1])).toEqual({ status: 'NO_CV', hypothetical: true });
      expect(ai.post).not.toHaveBeenCalled();
    });
  });
});
