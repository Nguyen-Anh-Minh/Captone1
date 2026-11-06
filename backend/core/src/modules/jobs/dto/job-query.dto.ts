import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

/** ST-08 filters of GET /jobs: keyword, location, field (ngành), job type, salary range, company. */
export class JobQuery {
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @IsString() @MaxLength(120) field?: string;
  @IsOptional() @IsString() @MaxLength(150) location?: string;
  @IsOptional() @IsIn(['INTERNSHIP', 'FRESHER', 'PART_TIME']) jobType?: string;
  /** Jobs paying at least this much (salary_max >= salaryMin). Jobs without a salary are excluded. */
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) salaryMin?: number;
  /** Jobs starting at most at this salary (salary_min <= salaryMax). */
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) salaryMax?: number;
  @IsOptional() @IsUUID() companyId?: string;
  @IsOptional() @IsIn(['newest', 'salary']) sort?: 'newest' | 'salary';
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50) size = 20;
}
