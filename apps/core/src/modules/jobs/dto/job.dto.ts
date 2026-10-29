import { Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min, ValidateNested,
} from 'class-validator';

export class JobSkillDto {
  @IsInt() skillId: number;
  @IsIn(['REQUIRED', 'PREFERRED']) requirement: 'REQUIRED' | 'PREFERRED';
  @IsOptional() @IsInt() @Min(1) @Max(5) minProficiency?: number;
}

export class JobDto {
  @IsString() @IsNotEmpty() @MaxLength(200) title: string;
  @IsIn(['INTERNSHIP', 'FRESHER', 'PART_TIME']) jobType: 'INTERNSHIP' | 'FRESHER' | 'PART_TIME';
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
}
