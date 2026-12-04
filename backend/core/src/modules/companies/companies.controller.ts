import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { RoleCode } from '../users/entities/user.entity';
import { CompaniesService } from './companies.service';
import { CompanyMembersService } from './company-members.service';
import { InviteMemberDto } from './dto/company-member.dto';
import { CompanyDto } from './dto/company.dto';

@Roles(RoleCode.BUSINESS)
@Controller('companies/me')
export class CompaniesController {
  constructor(private readonly companies: CompaniesService, private readonly members: CompanyMembersService) {}

  /** The company of this HR account, with the account's role in it (OWNER / MEMBER). */
  @Get() async mine(@CurrentUser() u: AuthUser) {
    const { company, role } = await this.companies.membership(u.id);
    return { ...company, myRole: role };
  }
  @Put() update(@CurrentUser() u: AuthUser, @Body() dto: CompanyDto) { return this.companies.updateMine(u.id, dto); }

  @Get('members') listMembers(@CurrentUser() u: AuthUser) { return this.members.list(u.id); }
  @Post('members') invite(@CurrentUser() u: AuthUser, @Body() dto: InviteMemberDto) { return this.members.invite(u.id, dto); }
  @Delete('members/:userId') remove(@CurrentUser() u: AuthUser, @Param('userId', ParseUUIDPipe) id: string) { return this.members.remove(u.id, id); }
}
