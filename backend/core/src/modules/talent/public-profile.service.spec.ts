import { NotFoundException } from '@nestjs/common';
import { AssessmentService } from '../competency/assessments/assessment.service';
import { ProfileService } from '../profile/profile.service';
import { UsersService } from '../users/users.service';
import { PublicProfileService } from './public-profile.service';

describe('PublicProfileService', () => {
  const make = (owner: unknown) => {
    const profiles = {
      findByPublicSlug: jest.fn().mockResolvedValue(owner),
      get: jest.fn().mockResolvedValue({
        headline: 'SV năm 4', field: 'CNTT', location: 'Đà Nẵng', summary: 'Backend',
        skills: [
          { id: 1, name: 'React', sourceCvVersionId: 'v1' },
          { id: 2, name: 'Docker', sourceCvVersionId: 'v1' },
          { id: 3, name: 'Excel', sourceCvVersionId: null },
        ],
      }),
    };
    const users = { findSummary: jest.fn().mockResolvedValue({ fullName: 'Trần Thị Mai', email: 'mai@x.vn' }) };
    const assessments = { verifiedSkills: jest.fn().mockResolvedValue([{ skillId: 1, name: 'React', level: 3, verifiedAt: new Date() }]) };
    return new PublicProfileService(profiles as unknown as ProfileService, assessments as unknown as AssessmentService,
      users as unknown as UsersService);
  };

  it('shows verified levels and CV skills, never contact data', async () => {
    const out = await make({ userId: 's1', cvSourceVersionId: 'v1', publicSince: new Date() }).view('slug');
    expect(out.fullName).toBe('Trần Thị Mai');
    expect(out.verifiedSkills).toEqual([expect.objectContaining({ name: 'React', level: 3 })]);
    expect(out.cvSkills).toEqual(['Docker']);
    expect(JSON.stringify(out)).not.toContain('mai@x.vn');
  });

  it('404 for an unknown or turned-off link', async () => {
    await expect(make(null).view('nope')).rejects.toThrow(NotFoundException);
  });
});
