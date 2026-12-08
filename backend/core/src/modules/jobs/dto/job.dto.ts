import { Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsBoolean, IsDateString, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min, ValidateNested,
} from 'class-validator';
import { JOB_TYPES, type JobType } from '../domain/job-rules';
import { QUALIFICATION_KINDS, type QualificationKind } from '../domain/qualifications';

export class JobSkillDto {
  @IsInt() skillId: number;
  @IsIn(['REQUIRED', 'PREFERRED']) requirement: 'REQUIRED' | 'PREFERRED';
  @IsOptional() @IsInt() @Min(1) @Max(5) minProficiency?: number;
}

export class JobQualificationDto {
  @IsIn(QUALIFICATION_KINDS) kind: QualificationKind;
  @IsString() @IsNotEmpty() @MaxLength(200) name: string;
  @IsIn(['REQUIRED', 'PREFERRED']) requirement: 'REQUIRED' | 'PREFERRED';
}

export class JobDto {
  @IsString() @IsNotEmpty() @MaxLength(200) title: string;
  @IsIn(JOB_TYPES) jobType: JobType;
  @IsString() @IsNotEmpty() field: string;
  @IsString() @IsNotEmpty() location: string;
  @IsOptional() @IsBoolean() isRemote?: boolean;
  @IsOptional() @IsInt() @Min(0) salaryMin?: number;
  @IsOptional() @IsInt() @Min(0) salaryMax?: number;
  @IsString() @IsNotEmpty() description: string;
  @IsString() @IsNotEmpty() requirements: string;
  @IsOptional() @IsString() benefits?: string;
  @IsOptional() @IsInt() @Min(0) experienceMonths?: number;
  @IsArray() @ArrayMaxSize(30) @ValidateNested({ each: true }) @Type(() => JobSkillDto) skills: JobSkillDto[];
  /** Degree / major / certification / licence requirements (optional, migration 0030). */
  @IsOptional() @IsArray() @ArrayMaxSize(15) @ValidateNested({ each: true }) @Type(() => JobQualificationDto)
  qualifications?: JobQualificationDto[];
  /** Application deadline, YYYY-MM-DD (s43): the job is open until the end of that day, Vietnam time, then disappears
   *  from lists and recommendations by itself. Omitted on a new job: 30 days. Omitted on an edit: unchanged. */
  @IsOptional() @IsDateString() expiresAt?: string;
}
