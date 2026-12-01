import { Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, Min, ValidateNested,
} from 'class-validator';

// Limits mirror backend/ai/app/schemas/cv_highlights.py, so a confirmed copy is never larger than what AI may produce.
export class ReviewEducationDto {
  @IsString() @IsNotEmpty() @MaxLength(200) school: string;
  @IsOptional() @IsString() @MaxLength(200) degree?: string | null;
  @IsOptional() @IsString() @MaxLength(60) period?: string | null;
  @IsOptional() @IsString() @MaxLength(40) gpa?: string | null;
}

export class ReviewExperienceDto {
  @IsString() @IsNotEmpty() @MaxLength(200) role: string;
  @IsOptional() @IsString() @MaxLength(200) organization?: string | null;
  @IsOptional() @IsString() @MaxLength(60) period?: string | null;
  @IsArray() @ArrayMaxSize(8) @IsString({ each: true }) @MaxLength(300, { each: true }) highlights: string[];
}

export class ReviewCertificationDto {
  @IsString() @IsNotEmpty() @MaxLength(200) name: string;
  @IsOptional() @IsString() @MaxLength(120) issuer?: string | null;
  @IsOptional() @IsString() @MaxLength(20) year?: string | null;
}

export class CvReviewDataDto {
  @IsArray() @ArrayMaxSize(6) @ValidateNested({ each: true }) @Type(() => ReviewEducationDto) education: ReviewEducationDto[];
  @IsArray() @ArrayMaxSize(10) @ValidateNested({ each: true }) @Type(() => ReviewExperienceDto) experience: ReviewExperienceDto[];
  @IsArray() @ArrayMaxSize(12) @ValidateNested({ each: true }) @Type(() => ReviewCertificationDto) certifications: ReviewCertificationDto[];
}

export class SaveCvReviewDto {
  @IsUUID('all') cvVersionId: string;
  /** 0 when nothing was saved yet for this CV version; otherwise the rowVersion the edit started from. */
  @IsInt() @Min(0) rowVersion: number;
  @ValidateNested() @Type(() => CvReviewDataDto) data: CvReviewDataDto;
  /** true = save and confirm; false = save as a draft (an earlier confirmation is withdrawn). */
  @IsBoolean() confirm: boolean;
}
