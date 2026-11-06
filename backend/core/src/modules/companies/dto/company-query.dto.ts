import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { CompanyVerificationStatus } from '../entities/company.entity';

/** Admin list of companies (AD-03.1). */
export class CompanyQuery {
  @IsOptional() @IsString() q?: string;
  @IsOptional() @IsIn(['PENDING', 'VERIFIED', 'REJECTED']) status?: CompanyVerificationStatus;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50) size = 20;
}
