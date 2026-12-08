import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { JOB_TYPES } from '../domain/job-rules';

/** ST-08 filters of GET /jobs: keyword, location, field (ngành), sector (nhóm ngành), job type, salary range, company. */
export class JobQuery {
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @IsString() @MaxLength(120) field?: string;
  /** Sector group (ADR-0008): matches every field mapped to it, e.g. "Công nghệ thông tin" also finds "Thiết bị di động". */
  @IsOptional() @IsString() @MaxLength(64) sector?: string;
  @IsOptional() @IsString() @MaxLength(150) location?: string;
  @IsOptional() @IsIn(JOB_TYPES) jobType?: string;
  /** Jobs paying at least this much (salary_max >= salaryMin). Jobs without a salary are excluded. */
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) salaryMin?: number;
  /** Jobs starting at most at this salary (salary_min <= salaryMax). */
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) salaryMax?: number;
  @IsOptional() @IsUUID() companyId?: string;
  /** PLATFORM = posted by an employer on SCIP; DATASET = real posting imported from a public dataset (migration 0040). */
  @IsOptional() @IsIn(['PLATFORM', 'DATASET']) origin?: 'PLATFORM' | 'DATASET';
  @IsOptional() @IsIn(['newest', 'salary']) sort?: 'newest' | 'salary';
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50) size = 20;
}
