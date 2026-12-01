import { ConflictException } from '@nestjs/common';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { AiClient } from '../../infrastructure/ai-client/ai-client.service';
import { StorageService } from '../../infrastructure/storage/storage.service';
import { ProfileService } from '../profile/profile.service';
import { CvReviewService, normaliseReview } from './cv-review.service';
import { CvHighlights, CvsService, emptyHighlights } from './cvs.service';
import { SaveCvReviewDto } from './dto/cv-review.dto';
import { CvAccessLog } from './entities/cv-access-log.entity';
import { Cv, CvVersion } from './entities/cv.entity';

const V = '11111111-1111-4111-8111-111111111111';
const aiH: CvHighlights = {
  ...emptyHighlights(), source: 'AI',
  education: [{ school: 'ĐH A', degree: null, period: null, gpa: null }],
  projects: [{ name: 'P', role: null, period: null, technologies: [], description: null }],
};
const data = {
  education: [{ school: '  ĐH Duy Tân ', degree: ' ', period: '2021 - 2025', gpa: '' }],
  experience: [{ role: 'Thực tập', organization: null, period: null, highlights: [' Làm API ', ''] }],
  certifications: [],
};
const dto = (o: Partial<SaveCvReviewDto> = {}) => ({ cvVersionId: V, rowVersion: 0, data, confirm: true, ...o }) as SaveCvReviewDto;

describe('CvReviewService', () => {
  let sql: string[];
  let existing: number | null;
  let cvs: { highlightsFromAi: jest.Mock };
  let profiles: { get: jest.Mock };
  let ds: { query: jest.Mock; transaction: jest.Mock };
  let service: CvReviewService;

  beforeEach(() => {
    sql = [];
    existing = null;
    cvs = { highlightsFromAi: jest.fn().mockResolvedValue({ cvVersionId: V, status: 'READY', highlights: aiH, otherSkills: [] }) };
    profiles = { get: jest.fn().mockResolvedValue({ cvSourceVersionId: V }) };
    const em = {
      query: jest.fn(async (q: string) => {
        sql.push(q.replace(/\s+/g, ' ').trim());
        if (/^SELECT row_version FROM/.test(q)) return existing === null ? [] : [{ row_version: existing }];
        if (/^SELECT row_version, confirmed_at/.test(q)) return [{ row_version: (existing ?? 0) + 1, confirmed_at: new Date('2026-11-28') }];
        return [];
      }),
    } as unknown as EntityManager;
    ds = { query: jest.fn().mockResolvedValue([]), transaction: jest.fn((fn: (e: EntityManager) => unknown) => fn(em)) };
    service = new CvReviewService(ds as unknown as DataSource, cvs as unknown as CvsService, profiles as unknown as ProfileService);
  });

  it('get: no CV yet → empty shape, nothing queried', async () => {
    cvs.highlightsFromAi.mockResolvedValue({ cvVersionId: null, status: null, highlights: null, otherSkills: [] });
    expect(await service.get('s1')).toEqual(expect.objectContaining({ cvVersionId: null, ai: null, saved: null, rowVersion: 0 }));
    expect(ds.query).not.toHaveBeenCalled();
  });

  it('get: AI copy limited to the reviewable sections, saved copy and rowVersion of the student own row', async () => {
    ds.query.mockResolvedValueOnce([{ data: JSON.stringify({ education: [], experience: [], certifications: [{ name: 'IELTS' }] }), row_version: 3, confirmed_at: null }]);
    const r = await service.get('s1');
    expect(ds.query.mock.calls[0][1]).toEqual([V, 's1']);
    expect(r.ai).toEqual({ education: aiH.education, experience: [], certifications: [] });
    expect(r.saved?.certifications).toEqual([{ name: 'IELTS' }]);
    expect(r.rowVersion).toBe(3);
    expect(r.previous).toBeNull();
  });

  it('get: nothing saved for this version → offers the last confirmed copy of an older version', async () => {
    ds.query.mockResolvedValueOnce([]).mockResolvedValueOnce([{ data: { education: [{ school: 'Cũ' }] }, confirmed_at: new Date() }]);
    const r = await service.get('s1');
    expect(r.previous?.data.education).toEqual([{ school: 'Cũ' }]);
    expect(ds.query.mock.calls[1][1]).toEqual(['s1', V]);
  });

  it('save: a CV version that is not the student current one → 409, nothing written', async () => {
    profiles.get.mockResolvedValue({ cvSourceVersionId: 'other' });
    await expect(service.save('s1', dto())).rejects.toBeInstanceOf(ConflictException);
    expect(ds.transaction).not.toHaveBeenCalled();
  });

  it('save: first save inserts with rowVersion 0, confirms, stores the normalised copy', async () => {
    const r = await service.save('s1', dto());
    const ins = sql.find((q) => q.startsWith('INSERT'))!;
    expect(ins).toContain('CURRENT_TIMESTAMP(3)');
    expect(r.rowVersion).toBe(1);
    expect(r.saved.education[0]).toEqual({ school: 'ĐH Duy Tân', degree: null, period: '2021 - 2025', gpa: null });
    expect(r.saved.experience[0].highlights).toEqual(['Làm API']);
  });

  it('save: draft update with the right rowVersion withdraws the confirmation', async () => {
    existing = 2;
    await service.save('s1', dto({ rowVersion: 2, confirm: false }));
    const up = sql.find((q) => q.startsWith('UPDATE'))!;
    expect(up).toContain('confirmed_at = NULL');
    expect(up).toContain('row_version = row_version + 1');
  });

  it('save: stale rowVersion (another tab saved) → 409, no write', async () => {
    existing = 4;
    await expect(service.save('s1', dto({ rowVersion: 3 }))).rejects.toBeInstanceOf(ConflictException);
    expect(sql.some((q) => /^(UPDATE|INSERT)/.test(q))).toBe(false);
    existing = null;
    await expect(service.save('s1', dto({ rowVersion: 1 }))).rejects.toBeInstanceOf(ConflictException);
  });

  it('save: two first saves at once — the duplicate key becomes 409', async () => {
    ds.transaction.mockRejectedValueOnce(Object.assign(new Error("Duplicate entry 'x' for key 'PRIMARY'"), { code: 'ER_DUP_ENTRY' }));
    await expect(service.save('s1', dto())).rejects.toBeInstanceOf(ConflictException);
  });

  it('normaliseReview trims text and turns blanks into null', () => {
    expect(normaliseReview({ education: [], experience: [], certifications: [{ name: ' AWS ', issuer: '', year: ' 2024 ' }] }).certifications)
      .toEqual([{ name: 'AWS', issuer: null, year: '2024' }]);
  });
});

describe('CvsService.currentHighlights with a confirmed review', () => {
  const make = (confirmedRows: unknown[]) => {
    const ds = {
      getRepository: () => ({ findOne: jest.fn().mockResolvedValue({ id: 's1', fullName: 'A' }) }),
      query: jest.fn().mockResolvedValue(confirmedRows),
    };
    return new CvsService(
      ds as unknown as DataSource, {} as StorageService,
      { get: jest.fn().mockResolvedValue({ cvSourceVersionId: V }) } as unknown as ProfileService,
      {} as Repository<Cv>, {} as Repository<CvVersion>, {} as Repository<CvAccessLog>,
      { post: jest.fn().mockResolvedValue({ highlights: aiH, highlightsStatus: 'READY' }) } as unknown as AiClient,
    );
  };

  it('confirmed sections replace the AI ones; the rest (projects) stays from the AI', async () => {
    const at = new Date('2026-11-28T00:00:00Z');
    const r = await make([{ data: { education: [{ school: 'ĐH Duy Tân' }], experience: [], certifications: [] }, confirmed_at: at }]).currentHighlights('s1');
    expect(r.highlights?.education).toEqual([{ school: 'ĐH Duy Tân' }]);
    expect(r.highlights?.projects).toEqual(aiH.projects);
    expect(r.confirmedAt).toBe(at);
  });

  it('no confirmed copy (none, or only a draft) → the AI reading as before', async () => {
    const r = await make([]).currentHighlights('s1');
    expect(r.highlights).toBe(aiH);
    expect(r.confirmedAt).toBeNull();
  });
});
