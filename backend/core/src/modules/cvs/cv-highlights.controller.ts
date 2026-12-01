import { Body, Controller, Get, Put } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { RoleCode } from '../users/entities/user.entity';
import { CvReviewService } from './cv-review.service';
import { CvsService } from './cvs.service';
import { SaveCvReviewDto } from './dto/cv-review.dto';

/** Profile section "Thông tin từ CV": always the current CV's projects, achievements, GPA, certificates, experience. */
@Roles(RoleCode.STUDENT)
@Controller('students/me')
export class CvHighlightsController {
  constructor(private readonly svc: CvsService, private readonly review: CvReviewService) {}

  @Get('cv-highlights')
  current(@CurrentUser() u: AuthUser) { return this.svc.currentHighlights(u.id); }

  /** Review page: what the AI read, the student's saved copy (draft or confirmed) and its rowVersion. */
  @Get('cv-review')
  getReview(@CurrentUser() u: AuthUser) { return this.review.get(u.id); }

  /** Save the corrected copy; `confirm: true` confirms it. 409 when the CV changed or another tab saved first. */
  @Put('cv-review')
  saveReview(@CurrentUser() u: AuthUser, @Body() dto: SaveCvReviewDto) { return this.review.save(u.id, dto); }
}
