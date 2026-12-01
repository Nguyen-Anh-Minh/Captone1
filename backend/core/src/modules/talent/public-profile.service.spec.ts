import { NotFoundException } from '@nestjs/common';
import { AssessmentService } from '../competency/assessments/assessment.service';
import { CvsService } from '../cvs/cvs.service';
import { ProfileService } from '../profile/profile.service';
import { UsersService } from '../users/users.service';
import { PublicProfileService } from './public-profile.service';

describe('PublicProfileService', () => {
  let cvs: { confirmedReview: jest.Mock };
  const make = (owner: unknown) => {
    cvs = { confirmedReview: jest.fn().mockResolvedValue({
      data: { education: [{ school: 'ĐH Duy Tân', degree: null, period: null, gpa: null }], experience: [], certifications: [{ name: 'TOEIC 750', issuer: null, year: null }] },
      confirmedAt: new Date('2026-11-28'),
    }) };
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
      users as unknown as UsersService, cvs as unknown as CvsService);
  };

  it('shows verified levels and CV skills, never contact data', async () => {
    const out = await make({ userId: 's1', cvSourceVersionId: 'v1', publicSince: new Date() }).view('slug');
    expect(out.fullName).toBe('Trần Thị Mai');
    expect(out.verifiedSkills).toEqual([expect.objectContaining({ name: 'React', level: 3 })]);
    expect(out.cvSkills).toEqual(['Docker']);
    expect(JSON.stringify(out)).not.toContain('mai@x.vn');
  });

  it('default scope (no choice saved): CV skills only, no confirmed CV sections, nothing read from cv_confirmed_data', async () => {
    const out = await make({ userId: 's1', cvSourceVersionId: 'v1', publicScope: null }).view('slug');
    expect(out.education).toEqual([]);
    expect(out.certifications).toEqual([]);
    expect(cvs.confirmedReview).not.toHaveBeenCalled();
  });

  it('shares only the sections the student chose, from the CONFIRMED copy', async () => {
    const out = await make({
      userId: 's1', cvSourceVersionId: 'v1', publicScope: { cvSkills: false, education: true, experience: false, certifications: false },
    }).view('slug');
    expect(cvs.confirmedReview).toHaveBeenCalledWith('s1', 'v1');
    expect(out.cvSkills).toEqual([]);
    expect(out.education).toEqual([expect.objectContaining({ school: 'ĐH Duy Tân' })]);
    expect(out.certifications).toEqual([]);
  });

  it('nothing confirmed yet → shared sections stay empty (the AI reading is never shown)', async () => {
    const svc = make({ userId: 's1', cvSourceVersionId: 'v1', publicScope: { cvSkills: true, education: true, experience: true, certifications: true } });
    cvs.confirmedReview.mockResolvedValue(null);
    const out = await svc.view('slug');
    expect([out.education, out.experience, out.certifications]).toEqual([[], [], []]);
    expect(out.confirmedAt).toBeNull();
  });

  it('404 for an unknown or turned-off link', async () => {
    await expect(make(null).view('nope')).rejects.toThrow(NotFoundException);
  });
});
