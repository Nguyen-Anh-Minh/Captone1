import { Injectable, NotFoundException } from '@nestjs/common';
import { AssessmentService } from '../competency/assessments/assessment.service';
import { ProfileService } from '../profile/profile.service';
import { UsersService } from '../users/users.service';

/**
 * Public competency profile (VERIFIED_HIRING_PLAN §6): a link the student shares with employers.
 * Shows name, the headline/field/summary the student wrote, verified skill levels and the skills found in the CV.
 * Never shows email, phone, the CV file or CV text.
 */
@Injectable()
export class PublicProfileService {
  constructor(
    private readonly profiles: ProfileService,
    private readonly assessments: AssessmentService,
    private readonly users: UsersService,
  ) {}

  setting(studentId: string) {
    return this.profiles.publicSetting(studentId);
  }

  set(studentId: string, on: boolean) {
    return this.profiles.setPublic(studentId, on);
  }

  async view(slug: string) {
    const owner = await this.profiles.findByPublicSlug(slug);
    if (!owner) throw new NotFoundException('Hồ sơ không tồn tại hoặc đã được tắt chế độ công khai.');
    const [profile, user, verified] = await Promise.all([
      this.profiles.get(owner.userId),
      this.users.findSummary(owner.userId),
      this.assessments.verifiedSkills(owner.userId),
    ]);
    const verifiedIds = new Set(verified.map((v) => v.skillId));
    const cvSkills = profile.skills
      .filter((s) => owner.cvSourceVersionId && s.sourceCvVersionId === owner.cvSourceVersionId && !verifiedIds.has(s.id))
      .map((s) => s.name);
    return {
      fullName: user?.fullName ?? '',
      headline: profile.headline, field: profile.field, location: profile.location, summary: profile.summary,
      verifiedSkills: verified.map(({ name, level, verifiedAt }) => ({ name, level, verifiedAt })),
      cvSkills,
      publicSince: owner.publicSince,
    };
  }
}
