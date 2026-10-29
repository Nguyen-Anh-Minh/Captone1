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

const dto = (over: Partial<JobDto> = {}): JobDto => ({
  title: 'Intern', jobType: 'INTERNSHIP', field: 'IT', location: 'Da Nang', description: 'D', requirements: 'R',
  skills: [{ skillId: 1, requirement: 'REQUIRED' }], ...over,
});

describe('JobsService', () => {
  let jobs: { findOne: jest.Mock; findOneBy: jest.Mock; save: jest.Mock; create: jest.Mock };
  let txRepo: { update: jest.Mock; delete: jest.Mock; insert: jest.Mock };
  let companies: jest.Mocked<Pick<CompaniesService, 'findMine'>>;
  let enqueue: jest.SpyInstance;
  let service: JobsService;

  beforeEach(() => {
    jobs = { findOne: jest.fn(), findOneBy: jest.fn(), save: jest.fn(async (j) => j), create: jest.fn((j) => j) };
    txRepo = { update: jest.fn(), delete: jest.fn(), insert: jest.fn() };
    companies = { findMine: jest.fn().mockResolvedValue({ id: 'c1' } as Company) };
    const em = { getRepository: () => txRepo } as unknown as EntityManager;
    const ds = { transaction: (fn: (em: EntityManager) => unknown) => fn(em) } as unknown as DataSource;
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
});
