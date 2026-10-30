import { Body, Controller, Get, Put } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../common/auth';
import { RoleCode } from '../users/entities/user.entity';
import { CompaniesService } from './companies.service';
import { CompanyDto } from './dto/company.dto';

@Roles(RoleCode.BUSINESS)
@Controller('companies/me')
export class CompaniesController {
  constructor(private readonly companies: CompaniesService) {}

  @Get() mine(@CurrentUser() u: AuthUser) { return this.companies.findMine(u.id); }
  @Put() update(@CurrentUser() u: AuthUser, @Body() dto: CompanyDto) { return this.companies.updateMine(u.id, dto); }
}
