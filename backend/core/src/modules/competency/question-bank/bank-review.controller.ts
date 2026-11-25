import { Controller, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import { Roles } from '../../../common/auth';
import { RoleCode } from '../../users/entities/user.entity';
import { BankReviewService } from './bank-review.service';

@Roles(RoleCode.ADMIN)
@Controller('admin/assessment-banks')
export class BankReviewController {
  constructor(private readonly svc: BankReviewService) {}

  @Get() list() { return this.svc.pending(); }
  @Get(':id') detail(@Param('id', ParseIntPipe) id: number) { return this.svc.detail(id); }
  @Post(':id/approve') approve(@Param('id', ParseIntPipe) id: number) { return this.svc.approve(id); }
  @Post(':id/retire') retire(@Param('id', ParseIntPipe) id: number) { return this.svc.retire(id); }
}
