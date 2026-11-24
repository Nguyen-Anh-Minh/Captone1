import { Injectable } from '@nestjs/common';
import { CvsService } from '../../cvs/cvs.service';
import { CurrentCvSkills, ProfileService } from '../../profile/profile.service';

/**
 * What "the student's current CV" is, for levels, assessments and the roadmap.
 * `since` = when the current CV was created: assessments graded and learning progress saved before it
 * belong to an earlier CV (possibly another person's, on a shared demo account) and are not counted.
 * No analysed CV -> no skills and `since` = null (nothing earlier is counted either).
 */
export interface CvScope extends CurrentCvSkills {
  since: Date | null;
}

@Injectable()
export class CvScopeService {
  constructor(private readonly profiles: ProfileService, private readonly cvs: CvsService) {}

  async current(studentId: string): Promise<CvScope> {
    const cv = await this.profiles.currentCvSkills(studentId);
    if (!cv.cvVersionId) return { ...cv, since: null };
    const found = await this.cvs.findVersionWithOwner(cv.cvVersionId, true);
    if (!found || found.studentId !== studentId) return { cvVersionId: null, skills: new Map(), since: null };
    return { ...cv, since: found.version.cv.createdAt };
  }
}
