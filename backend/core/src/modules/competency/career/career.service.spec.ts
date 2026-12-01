import { DataSource } from 'typeorm';
import { CvsService } from '../../cvs/cvs.service';
import { JobsService } from '../../jobs/jobs.service';
import { ProfileService } from '../../profile/profile.service';
import { CareerService } from './career.service';

const profile = (skills: { id: number; name: string }[]) => ({ get: jest.fn().mockResolvedValue({ cvSourceVersionId: 'v1', field: null, skills }) });
const jobs = { studentSectors: jest.fn().mockResolvedValue({ sectors: ['Kế toán - Tài chính'], source: 'CV' }) };
const cvs = { latestParsedVersionId: jest.fn() };

describe('CareerService.radar', () => {
  it('counts demand per skill in the student sectors, marks owned / learning / foundation skills, labels the data scope', async () => {
    const query = jest.fn(async (sql: string, _params?: unknown[]) => {
      if (sql.includes('COUNT(*) AS jobs')) return [{ jobs: 20, companies: 8 }];
      if (sql.includes('GROUP BY s.id')) return [
        { id: 1, name: 'Excel', sector: null, category: null, jobs: 15, required: 12, preferred: 3, companies: 7 },
        { id: 2, name: 'Kế toán thuế', sector: 'Kế toán - Tài chính', category: null, jobs: 10, required: 10, preferred: 0, companies: 5 },
      ];
      if (sql.includes('FROM learning_progress')) return [{ skillId: 2, status: 'IN_PROGRESS' }];
      if (sql.includes("relation = 'PREREQUISITE'")) return [{ skillId: 1 }];
      return [];
    });
    const svc = new CareerService({ query } as unknown as DataSource, profile([{ id: 1, name: 'Excel' }]) as unknown as ProfileService,
      jobs as unknown as JobsService, cvs as unknown as CvsService);
    const out = await svc.radar('s1', {});
    expect(out.scope).toMatchObject({ sectors: ['Kế toán - Tài chính'], totalJobs: 20, companies: 8, sectorSource: 'CV' });
    expect(out.items).toEqual([
      expect.objectContaining({ skillId: 1, owned: true, share: 75, foundation: true, learning: null }),
      expect.objectContaining({ skillId: 2, owned: false, required: 10, learning: 'IN_PROGRESS', foundation: false }),
    ]);
    expect(out.summary).toEqual({ owned: 1, missing: 1 });
    expect(out.note).toContain('không đại diện');
    // the sector filter is a bound parameter, never concatenated
    expect(query.mock.calls[0][1]).toEqual(['Kế toán - Tài chính']);
  });
});

describe('CareerService.dna', () => {
  it('groups the student skills by industry > domain > specialization with missing skills and shared skills', async () => {
    const query = jest.fn(async (sql: string) => {
      if (sql.includes('FROM career_nodes n')) return [
        { id: 1, parentId: null, kind: 'DOMAIN', name: 'Kế toán', industry: 'Kế toán - Tài chính' },
        { id: 2, parentId: 1, kind: 'SPECIALIZATION', name: 'Kế toán thuế', industry: 'Kế toán - Tài chính' },
        { id: 3, parentId: null, kind: 'DOMAIN', name: 'Phân tích dữ liệu', industry: 'Công nghệ thông tin' },
      ];
      if (sql.includes('FROM skill_career_nodes') && sql.includes('skill_id IN')) return [{ skillId: 1, nodeId: 2 }, { skillId: 1, nodeId: 3 }];
      if (sql.includes('COUNT(DISTINCT j.id) AS jobs') && sql.includes('s.canonical_name')) return [
        { nodeId: 2, skillId: 1, name: 'Excel', jobs: 9 }, { nodeId: 2, skillId: 5, name: 'Luật thuế', jobs: 4 },
      ];
      if (sql.includes('GROUP BY scn.node_id')) return [{ nodeId: 2, jobs: 11 }];
      return [];
    });
    const svc = new CareerService({ query } as unknown as DataSource,
      profile([{ id: 1, name: 'Excel' }, { id: 9, name: 'Thuyết trình' }]) as unknown as ProfileService,
      jobs as unknown as JobsService, cvs as unknown as CvsService);
    const out = await svc.dna('s1');
    expect(out.empty).toBe(false);
    const ketoan = out.industries.find((i) => i.name === 'Kế toán - Tài chính')!;
    expect(ketoan.domains[0]).toMatchObject({ name: 'Kế toán', ownedSkills: 1 });
    expect(ketoan.domains[0].groups[0]).toMatchObject({
      name: 'Kế toán thuế', openJobs: 11, ownedSkills: [{ skillId: 1, name: 'Excel' }], missingSkills: [{ skillId: 5, name: 'Luật thuế', jobs: 4 }],
    });
    expect(out.shared).toEqual([{ skillId: 1, name: 'Excel', domains: 2 }]);
    expect(out.unclassified).toEqual([{ skillId: 9, name: 'Thuyết trình' }]);
  });

  it('is empty (no invented content) when the profile has no skills', async () => {
    const svc = new CareerService({ query: jest.fn() } as unknown as DataSource, profile([]) as unknown as ProfileService,
      jobs as unknown as JobsService, cvs as unknown as CvsService);
    expect(await svc.dna('s1')).toMatchObject({ empty: true, industries: [] });
  });
});

describe('CareerService.mobility', () => {
  it('splits directions into direct / related (main industry) and transfer (other industries), with licence counts', async () => {
    const query = jest.fn(async (sql: string, _p?: unknown[]) => {
      if (sql.includes('FROM career_nodes n')) return [
        { id: 1, parentId: null, kind: 'DOMAIN', name: 'Kế toán', industry: 'Kế toán - Tài chính' },
        { id: 2, parentId: 1, kind: 'SPECIALIZATION', name: 'Kế toán thuế', industry: 'Kế toán - Tài chính' },
        { id: 3, parentId: 1, kind: 'SPECIALIZATION', name: 'Kiểm toán', industry: 'Kế toán - Tài chính' },
        { id: 4, parentId: null, kind: 'DOMAIN', name: 'Dữ liệu', industry: 'Công nghệ thông tin' },
        { id: 5, parentId: 4, kind: 'SPECIALIZATION', name: 'Phân tích dữ liệu', industry: 'Công nghệ thông tin' },
        { id: 6, parentId: 4, kind: 'SPECIALIZATION', name: 'Lập trình nhúng', industry: 'Công nghệ thông tin' },
      ];
      if (sql.includes('FROM skill_career_nodes scn JOIN skills s')) return [
        { nodeId: 2, skillId: 1, name: 'Excel' }, { nodeId: 2, skillId: 2, name: 'Luật thuế' }, { nodeId: 2, skillId: 7, name: 'Kế toán' },
        { nodeId: 3, skillId: 7, name: 'Kế toán' }, { nodeId: 3, skillId: 8, name: 'Chuẩn mực kiểm toán' },
        { nodeId: 5, skillId: 1, name: 'Excel' }, { nodeId: 5, skillId: 9, name: 'SQL' },
        { nodeId: 6, skillId: 10, name: 'C' },
      ];
      if (sql.includes("relation IN ('IMPLIES','SIMILAR')")) return [{ skillId: 9 }];
      if (sql.includes("q.kind = 'LICENSE'")) return [{ nodeId: 3, jobs: 2 }];
      if (sql.includes('GROUP BY scn.node_id')) return [{ nodeId: 2, jobs: 6 }, { nodeId: 3, jobs: 4 }, { nodeId: 5, jobs: 9 }];
      if (sql.includes('GROUP BY js.skill_id')) return [{ skillId: 2, jobs: 5 }, { skillId: 8, jobs: 3 }, { skillId: 9, jobs: 20 }];
      return [];
    });
    const svc = new CareerService({ query } as unknown as DataSource,
      profile([{ id: 1, name: 'Excel' }, { id: 7, name: 'Kế toán' }]) as unknown as ProfileService,
      jobs as unknown as JobsService, cvs as unknown as CvsService);
    const out = await svc.mobility('s1');
    expect(out.primaryIndustry).toBe('Kế toán - Tài chính');
    expect(out.direct.map((d) => d.name)).toEqual(['Kế toán thuế']);
    expect(out.direct[0]).toMatchObject({ domain: 'Kế toán', haveSkills: ['Excel', 'Kế toán'], toLearn: [{ skillId: 2, name: 'Luật thuế', jobs: 5 }], openJobs: 6 });
    expect(out.related.map((d) => d.name)).toEqual(['Kiểm toán']);
    expect(out.related[0].licensedJobs).toBe(2);
    // other industry reached through a shared skill (Excel) and a SIMILAR/IMPLIES skill (SQL); no skill at all → absent
    expect(out.transfer.map((d) => d.name)).toEqual(['Phân tích dữ liệu']);
    expect(out.transfer[0]).toMatchObject({ haveSkills: ['Excel'], transferableSkills: ['SQL'] });
  });
});

