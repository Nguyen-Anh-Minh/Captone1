import { Controller, Get } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { RoleCode } from '../users/entities/user.entity';
import { CvsService } from './cvs.service';

/** Profile section "Thông tin từ CV": always the current CV's projects, achievements, GPA, certificates, experience. */
@Roles(RoleCode.STUDENT)
@Controller('students/me')
export class CvHighlightsController {
  constructor(private readonly svc: CvsService) {}

  @Get('cv-highlights')
  current(@CurrentUser() u: AuthUser) { return this.svc.currentHighlights(u.id); }
}
