import { AiClient } from '../../infrastructure/ai-client/ai-client.service';
import { CvsService } from '../cvs/cvs.service';
import { JobsService } from '../jobs/jobs.service';
import { ProfileService } from '../profile/profile.service';
import { MatchService } from './match.service';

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
      findPublicSummaries: jest.fn().mockResolvedValue(new Map([['j1', { id: 'j1', title: 'FE', companyName: 'Co', status: 'PUBLISHED' }]])),
      studentSectors: jest.fn().mockResolvedValue({ sectors, source: sectors.length ? 'CV' : null }),
    };
    const profiles = { get: jest.fn().mockResolvedValue({ cvSourceVersionId, field: 'Công nghệ thông tin' }) };
    const cvs = { latestParsedVersionId: jest.fn().mockResolvedValue(null) };
    const svc = new MatchService(ai as unknown as AiClient, cvs as unknown as CvsService, {} as never, jobs as unknown as JobsService,
      profiles as unknown as ProfileService);
    return { svc, ai, jobs };
  };

  it('ranks open jobs for the current CV and drops jobs that no longer exist', async () => {
    const { svc, ai } = make('v1');
    const out = await svc.recommended('s1');
    expect(ai.post).toHaveBeenCalledWith('/internal/ai/recommend',
      { cvVersionId: 'v1', limit: 10, sectors: ['Công nghệ thông tin'] }, 30_000);
    expect(out.items).toHaveLength(1);
    expect(out.items[0]).toMatchObject({ score: 82, job: { title: 'FE' } });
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
});
