import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

/** GET /companies/me/applications — every applicant of the company (ATS board and table). */
export class HrApplicationQuery {
  @IsOptional() @IsUUID() jobId?: string;
  @IsOptional() @IsIn(['SUBMITTED', 'UNDER_REVIEW', 'INTERVIEW', 'ACCEPTED', 'REJECTED']) status?: string;
  /** Candidate name or email, or job title (contains, case-insensitive). */
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @IsIn(['matchScore', 'appliedAt']) sort?: 'matchScore' | 'appliedAt';
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  /** Up to 200 so the board can show every card of a job at once. */
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(200) size?: number;
}

export class DashboardQuery {
  @IsOptional() @Type(() => Number) @IsInt() days?: number;
}
