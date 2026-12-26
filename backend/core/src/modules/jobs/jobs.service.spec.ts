import { ForbiddenException, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { DataSource, EntityManager, Repository } from 'typeorm';
import * as outbox from '../../infrastructure/messaging/outbox';
import { CompaniesService } from '../companies/companies.service';
import { Company } from '../companies/entities/company.entity';
import { contentHash } from './domain/job-rules';
import { JobDto } from './dto/job.dto';
import { Bookmark } from './entities/bookmark.entity';
import { JobPosting } from './entities/job-posting.entity';
import { JobsService } from './jobs.service';
import { SECTORS } from './domain/sectors';

const dto = (over: Partial<JobDto> = {}): JobDto => ({
  title: 'Intern', jobType: 'INTERNSHIP', field: 'IT', location: 'Da Nang', description: 'D', requirements: 'R',
  skills: [{ skillId: 1, requirement: 'REQUIRED' }], ...over,
});

describe('JobsService', () => {
  let jobs: {
    findOne: jest.Mock; findOneBy: jest.Mock; save: jest.Mock; create: jest.Mock; find: jest.Mock;
    createQueryBuilder: jest.Mock; manager: { query: jest.Mock };
  };
  let qb: Record<string, jest.Mock>;
  let txRepo: { update: jest.Mock; delete: jest.Mock; insert: jest.Mock };
  let storedQualifications: jest.Mock;
  let companies: jest.Mocked<Pick<CompaniesService, 'findMine'>>;
  let enqueue: jest.SpyInstance;
  let service: JobsService;

  beforeEach(() => {
    qb = {};
    for (const m of ['innerJoinAndSelect', 'innerJoin', 'where', 'andWhere', 'orderBy', 'addOrderBy', 'skip', 'take', 'select', 'addSelect', 'groupBy', 'limit']) {
      qb[m] = jest.fn().mockReturnValue(qb);
    }
    qb.getManyAndCount = jest.fn().mockResolvedValue([[], 0]);
    qb.getRawMany = jest.fn();
    jobs = {
      findOne: jest.fn(), findOneBy: jest.fn(), save: jest.fn(async (j) => j), create: jest.fn((j) => j), find: jest.fn(),
      createQueryBuilder: jest.fn().mockReturnValue(qb), manager: { query: jest.fn() },
    };
    txRepo = { update: jest.fn(), delete: jest.fn(), insert: jest.fn() };
    companies = { findMine: jest.fn().mockResolvedValue({ id: 'c1' } as Company) };
    const em = { getRepository: () => txRepo } as unknown as EntityManager;
    storedQualifications = jest.fn().mockResolvedValue([]);
    const ds = {
      transaction: (fn: (em: EntityManager) => unknown) => fn(em),
      getRepository: () => ({ findBy: storedQualifications }),
      query: jest.fn(async (sql: string) => (sql.includes('FROM industries')
        ? SECTORS.map((name) => ({ name }))
        : [{ sector: 'Công nghệ thông tin', jobCount: '12' }, { sector: 'Kinh doanh - Marketing', jobCount: '3' }])),
    } as unknown as DataSource;
    enqueue = jest.spyOn(outbox, 'enqueueEvent').mockResolvedValue(undefined);
    service = new JobsService(
      ds,
      companies as unknown as CompaniesService,
      jobs as unknown as Repository<JobPosting>,
      {} as Repository<Bookmark>,
    );
  });

  afterEach(() => enqueue.mockRestore());

  it('detail hides jobs that are not open', async () => {
    jobs.findOne.mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ status: 'PENDING', expiresAt: null } as JobPosting)
      .mockResolvedValueOnce({ status: 'PUBLISHED', expiresAt: new Date(Date.now() - 1000) } as JobPosting);
    for (let i = 0; i < 3; i++) await expect(service.detail('j1')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('create starts PENDING under the employer company and rejects min > max salary', async () => {
    const job = await service.create('u1', dto());
    expect(job).toMatchObject({ companyId: 'c1', status: 'PENDING', isRemote: false, contentHash: contentHash(dto()) });
    await expect(service.create('u1', dto({ salaryMin: 500, salaryMax: 100 }))).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it('update of another company job is forbidden', async () => {
    jobs.findOneBy.mockResolvedValue({ id: 'j1', companyId: 'other' } as JobPosting);
    await expect(service.update('u1', 'j1', dto())).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('update of a PUBLISHED job with new content enqueues job.updated', async () => {
    jobs.findOneBy.mockResolvedValue({ id: 'j1', companyId: 'c1', status: 'PUBLISHED', contentHash: 'old' } as JobPosting);
    await service.update('u1', 'j1', dto());
    expect(enqueue).toHaveBeenCalledWith(expect.anything(), 'job.updated', { jobId: 'j1', contentHash: contentHash(dto()) });
  });

  describe('qualifications (migration 0030)', () => {
    const lic = { kind: 'LICENSE' as const, name: 'Chứng chỉ hành nghề', requirement: 'REQUIRED' as const };
    beforeEach(() => {
      jobs.findOneBy.mockResolvedValue({ id: 'j1', companyId: 'c1', status: 'PUBLISHED', contentHash: 'old' } as JobPosting);
      storedQualifications.mockResolvedValue([{ ...lic, id: 7, jobId: 'j1' }]);
    });

    it('not sent: current ones are kept and still part of the content hash', async () => {
      await service.update('u1', 'j1', dto());
      expect(txRepo.delete).toHaveBeenCalledTimes(1); // job_skills only
      expect(txRepo.update).toHaveBeenCalledWith('j1', expect.objectContaining({
        contentHash: contentHash({ ...dto(), qualifications: [lic] }) }));
    });

    it('[] clears them', async () => {
      await service.update('u1', 'j1', dto({ qualifications: [] }));
      expect(txRepo.delete).toHaveBeenCalledTimes(2);
      expect(txRepo.insert).toHaveBeenCalledTimes(1); // job_skills only, nothing to insert
      expect(txRepo.update).toHaveBeenCalledWith('j1', expect.objectContaining({ contentHash: contentHash(dto()) }));
    });

    it('a new list is validated and replaces them in the same transaction', async () => {
      const major = { kind: 'MAJOR' as const, name: ' Y đa khoa ', requirement: 'PREFERRED' as const };
      await service.update('u1', 'j1', dto({ qualifications: [major] }));
      expect(txRepo.insert).toHaveBeenLastCalledWith([{ ...major, name: 'Y đa khoa', jobId: 'j1' }]);
      await expect(service.update('u1', 'j1', dto({ qualifications: [{ kind: 'DEGREE', name: 'Đại học', requirement: 'REQUIRED' }] })))
        .rejects.toBeInstanceOf(UnprocessableEntityException);
    });

    it('create stores validated qualifications and hashes them', async () => {
      const job = await service.create('u1', dto({ qualifications: [lic] }));
      expect(job).toMatchObject({ qualifications: [lic], contentHash: contentHash({ ...dto(), qualifications: [lic] }) });
    });

    it('another company job cannot be changed', async () => {
      jobs.findOneBy.mockResolvedValue({ id: 'j1', companyId: 'other' } as JobPosting);
      await expect(service.update('u1', 'j1', dto({ qualifications: [] }))).rejects.toBeInstanceOf(ForbiddenException);
      expect(txRepo.delete).not.toHaveBeenCalled();
    });
  });

  it('update of a PENDING job does not enqueue events', async () => {
    jobs.findOneBy.mockResolvedValue({ id: 'j1', companyId: 'c1', status: 'PENDING', contentHash: 'old' } as JobPosting);
    await service.update('u1', 'j1', dto());
    expect(enqueue).not.toHaveBeenCalled();
  });

  it('close: PUBLISHED -> CLOSED with job.closed; already CLOSED is a no-op', async () => {
    jobs.findOneBy.mockResolvedValueOnce({ id: 'j1', companyId: 'c1', status: 'PUBLISHED' } as JobPosting)
      .mockResolvedValueOnce({ id: 'j1', companyId: 'c1', status: 'CLOSED' } as JobPosting);
    await service.close('u1', 'j1');
    expect(txRepo.update).toHaveBeenCalledWith('j1', { status: 'CLOSED' });
    expect(enqueue).toHaveBeenCalledWith(expect.anything(), 'job.closed', { jobId: 'j1' });
    await service.close('u1', 'j1');
    expect(txRepo.update).toHaveBeenCalledTimes(1);
  });

  it('search applies salary range, company filter and salary sort with paging', async () => {
    const r = await service.search({ salaryMin: 5000000, salaryMax: 8000000, companyId: 'c1', sort: 'salary', page: 2, size: 10 });
    expect(qb.andWhere).toHaveBeenCalledWith('j.salary_max >= :smin', { smin: 5000000 });
    expect(qb.andWhere).toHaveBeenCalledWith('j.salary_min <= :smax', { smax: 8000000 });
    expect(qb.andWhere).toHaveBeenCalledWith('j.company_id = :cid', { cid: 'c1' });
    expect(qb.orderBy).toHaveBeenCalledWith('j.salaryMax', 'DESC');
    expect(qb.skip).toHaveBeenCalledWith(10);
    expect(r).toEqual({ items: [], total: 0, page: 2, size: 10 });
  });

  it('search "newest" lists SCIP postings before imported dataset postings', async () => {
    await service.search({ page: 1, size: 10 });
    expect(qb.addOrderBy).toHaveBeenCalledWith('j.origin', 'DESC');
    expect(qb.addOrderBy).toHaveBeenCalledWith('j.publishedAt', 'DESC');
  });

  it('homeSummary converts counts to numbers and totals the fields', async () => {
    qb.getRawMany.mockResolvedValueOnce([{ field: 'IT', jobCount: '12' }, { field: 'Logistics', jobCount: '3' }])
      .mockResolvedValueOnce([{ id: 'c1', name: 'Sao Viet', logoUrl: null, industry: 'IT', location: 'Da Nang', openJobs: '5' }]);
    const h = await service.homeSummary();
    expect(h.totalJobs).toBe(15);
    expect(h.fields).toEqual([{ field: 'IT', jobCount: 12 }, { field: 'Logistics', jobCount: 3 }]);
    expect(h.topCompanies[0]).toMatchObject({ id: 'c1', openJobs: 5 });
    // ADR-0008 / migration 0031: every active industry is listed, busiest first, empty ones with 0.
    expect(h.sectors).toHaveLength(10);
    expect(h.sectors.slice(0, 2)).toEqual([{ sector: 'Công nghệ thông tin', jobCount: 12 }, { sector: 'Kinh doanh - Marketing', jobCount: 3 }]);
    expect(h.sectors[2].jobCount).toBe(0);
  });

  it('myJobs adds applicant counts, 0 for jobs without applications', async () => {
    jobs.find.mockResolvedValue([{ id: 'j1' }, { id: 'j2' }]);
    jobs.manager.query.mockResolvedValue([{ jobId: 'j1', total: '4', fresh: '1', goodFit: '2' }]);
    const list = await service.myJobs('u1');
    expect(jobs.manager.query).toHaveBeenCalledWith(expect.stringContaining('FROM applications'), [70, ['j1', 'j2']]);
    expect(list).toEqual([
      { id: 'j1', applicationCount: 4, newApplicationCount: 1, goodFitCount: 2 },
      { id: 'j2', applicationCount: 0, newApplicationCount: 0, goodFitCount: 0 },
    ]);
  });
});

describe('JobsService.industryNames', () => {
  const svc = (query: jest.Mock) => new JobsService({ query } as never, {} as never, {} as never, {} as never);
  it('reads the industries Admin manages, falls back to the shipped list when the table is missing', async () => {
    expect(await svc(jest.fn().mockResolvedValue([{ name: 'Nông nghiệp' }])).industryNames()).toEqual(['Nông nghiệp']);
    expect(await svc(jest.fn().mockRejectedValue(new Error('no table'))).industryNames()).toEqual([...SECTORS]);
  });
});
