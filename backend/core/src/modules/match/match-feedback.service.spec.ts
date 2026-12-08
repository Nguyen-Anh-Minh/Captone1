import { ConflictException } from '@nestjs/common';
import { MatchFeedbackService } from './match-feedback.service';

describe('MatchFeedbackService (TC-JB-11)', () => {
  const profiles = { get: jest.fn().mockResolvedValue({ cvSourceVersionId: 'cv-1' }) };
  const cvs = { latestParsedVersionId: jest.fn() };

  it('stores one feedback per match result (upsert) on the current CV score', async () => {
    const ds = { query: jest.fn().mockResolvedValueOnce([{ id: 'm-1' }]).mockResolvedValueOnce({}) };
    const svc = new MatchFeedbackService(ds as never, profiles as never, cvs as never);
    const out = await svc.submit('s-1', 'job-1', 'TOO_HIGH', '  ');
    expect(out).toMatchObject({ jobId: 'job-1', rating: 'TOO_HIGH', note: null });
    expect(ds.query.mock.calls[0][1]).toEqual(['cv-1', 'job-1']);
    expect(ds.query.mock.calls[1][0]).toContain('ON DUPLICATE KEY UPDATE');
    expect(ds.query.mock.calls[1][1].slice(1, 5)).toEqual(['s-1', 'm-1', 'job-1', 'TOO_HIGH']);
  });

  it('refuses feedback when the job has no score for the current CV', async () => {
    const ds = { query: jest.fn().mockResolvedValueOnce([]) };
    const svc = new MatchFeedbackService(ds as never, profiles as never, cvs as never);
    await expect(svc.submit('s-1', 'job-1', 'TOO_LOW')).rejects.toBeInstanceOf(ConflictException);
  });
});
