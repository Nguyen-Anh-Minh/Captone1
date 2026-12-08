import { BadRequestException } from '@nestjs/common';
import { JobDraftsService, MAX_DRAFT_BYTES } from './job-drafts.service';

describe('JobDraftsService (TC-JB-17)', () => {
  const companies = { membership: jest.fn().mockResolvedValue({ company: { id: 'c-1' }, role: 'MEMBER' }) };

  it('saves the draft on the server for this HR and company (upsert)', async () => {
    const ds = { query: jest.fn().mockResolvedValue({}) };
    const svc = new JobDraftsService(ds as never, companies as never);
    const out = await svc.save('hr-1', { title: 'Kế toán thuế' }, 2);
    expect(out).toMatchObject({ values: { title: 'Kế toán thuế' }, step: 2 });
    expect(ds.query.mock.calls[0][0]).toContain('ON DUPLICATE KEY UPDATE');
    expect(ds.query.mock.calls[0][1]).toEqual(['hr-1', 'c-1', JSON.stringify({ values: { title: 'Kế toán thuế' }, step: 2 })]);
  });

  it('reads a draft saved from another browser', async () => {
    const ds = { query: jest.fn().mockResolvedValue([{ payload: '{"values":{"title":"A"},"step":3}', updatedAt: new Date(0) }]) };
    const svc = new JobDraftsService(ds as never, companies as never);
    expect(await svc.get('hr-1')).toEqual({ values: { title: 'A' }, step: 3, updatedAt: new Date(0) });
  });

  it('refuses an oversized draft', async () => {
    const svc = new JobDraftsService({ query: jest.fn() } as never, companies as never);
    await expect(svc.save('hr-1', { description: 'x'.repeat(MAX_DRAFT_BYTES) })).rejects.toBeInstanceOf(BadRequestException);
  });
});
