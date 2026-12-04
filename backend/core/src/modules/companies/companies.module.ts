import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CompaniesController } from './companies.controller';
import { AuthModule } from '../auth/auth.module';
import { CompaniesService } from './companies.service';
import { CompanyMembersService } from './company-members.service';
import { Company } from './entities/company.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Company]), AuthModule],
  controllers: [CompaniesController],
  providers: [CompaniesService, CompanyMembersService],
  exports: [CompaniesService],
})
export class CompaniesModule {}
