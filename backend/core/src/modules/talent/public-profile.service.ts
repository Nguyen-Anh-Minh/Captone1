import { Injectable, NotFoundException } from '@nestjs/common';
import { AssessmentService } from '../competency/assessments/assessment.service';
import { CvsService } from '../cvs/cvs.service';
import { DEFAULT_PUBLIC_SCOPE, ProfileService, type PublicOptions } from '../profile/profile.service';
import { UsersService } from '../users/users.service';

/**
 * Public competency profile (VERIFIED_HIRING_PLAN §6): a link the student shares with employers.
 * Shows name, the headline/field/summary the student wrote, verified skill levels and, as the student chose (Skill
 * Passport scope, 0036): the skills found in the CV and the education / experience / certifications they CONFIRMED.
 * Never shows email, phone, the CV file, CV text or the unconfirmed AI reading. Expired links and links of locked or
 * deleted accounts answer 404 like unknown ones (ProfileService.findByPublicSlug).
 */
@Injectable()
export class PublicProfileService {
  constructor(
    private readonly profiles: ProfileService,
    private readonly assessments: AssessmentService,
    private readonly users: UsersService,
    private readonly cvs: CvsService,
  ) {}

  setting(studentId: string) {
    return this.profiles.publicSetting(studentId);
  }

  set(studentId: string, on: boolean, opts: PublicOptions = {}) {
    return this.profiles.setPublic(studentId, on, opts);
  }

  async view(slug: string) {
    const owner = await this.profiles.findByPublicSlug(slug);
    if (!owner) throw new NotFoundException('Hồ sơ không tồn tại hoặc đã được tắt chế độ công khai.');
    const [profile, user, verified] = await Promise.all([
      this.profiles.get(owner.userId),
      this.users.findSummary(owner.userId),
      this.assessments.verifiedSkills(owner.userId),
    ]);
    const scope = { ...DEFAULT_PUBLIC_SCOPE, ...(owner.publicScope ?? {}) };
    const verifiedIds = new Set(verified.map((v) => v.skillId));
    const cvSkills = !scope.cvSkills ? [] : profile.skills
      .filter((s) => owner.cvSourceVersionId && s.sourceCvVersionId === owner.cvSourceVersionId && !verifiedIds.has(s.id))
      .map((s) => s.name);
    // Only what the student CONFIRMED (cv_confirmed_data) and chose to share; never the raw AI reading.
    const wantsCvSections = scope.education || scope.experience || scope.certifications;
    const confirmed = wantsCvSections && owner.cvSourceVersionId
      ? await this.cvs.confirmedReview(owner.userId, owner.cvSourceVersionId) : null;
    return {
      fullName: user?.fullName ?? '',
      headline: profile.headline, field: profile.field, location: profile.location, summary: profile.summary,
      verifiedSkills: verified.map(({ name, level, verifiedAt }) => ({ name, level, verifiedAt })),
      cvSkills,
      education: scope.education ? confirmed?.data.education ?? [] : [],
      experience: scope.experience ? confirmed?.data.experience ?? [] : [],
      certifications: scope.certifications ? confirmed?.data.certifications ?? [] : [],
      confirmedAt: confirmed?.confirmedAt ?? null,
      publicSince: owner.publicSince,
      expiresAt: owner.publicExpiresAt ?? null,
    };
  }
}
