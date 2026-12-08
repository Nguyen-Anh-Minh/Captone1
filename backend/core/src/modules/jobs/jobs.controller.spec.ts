import { publicJob } from './jobs.controller';

describe('publicJob', () => {
  it('keeps the company card fields and drops owner, moderation notes and suspension reason', () => {
    const job = { id: 'j', company: { id: 'c', name: 'A', logoUrl: null, ownerUserId: 'u', suspensionReason: 'x', infoRequestNote: 'y', suspendedAt: null } };
    expect(publicJob(job).company).toEqual({ id: 'c', name: 'A', logoUrl: null });
    expect(publicJob({ id: 'k', company: null })).toEqual({ id: 'k', company: null });
  });
});
