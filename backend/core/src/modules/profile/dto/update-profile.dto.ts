import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import { CAREER_LEVELS, EMPLOYMENT_TYPES, type CareerLevel, type EmploymentType } from '../entities/student-profile.entity';

/** 2 billion VND/month: above any real salary, below INT UNSIGNED. */
export const MAX_SALARY = 2_000_000_000;

export class UpdateProfileDto {
  @IsOptional() @IsString() @MaxLength(200) headline?: string;
  @IsOptional() @IsString() @MaxLength(120) field?: string;
  @IsOptional() @IsString() @MaxLength(120) location?: string;
  @IsOptional() @IsString() @MaxLength(4000) summary?: string;
  /** null clears the value; the range rule (max >= min) is checked in ProfileService.update against the stored pair. */
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsInt() @Min(0) @Max(MAX_SALARY) desiredSalaryMin?: number | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsInt() @Min(0) @Max(MAX_SALARY) desiredSalaryMax?: number | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsIn([...CAREER_LEVELS]) careerLevel?: CareerLevel | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsIn([...EMPLOYMENT_TYPES]) employmentType?: EmploymentType | null;
}
