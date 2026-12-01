import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional, IsString, MaxLength, MinLength, ValidateNested } from 'class-validator';

export class InviteDto {
  @IsOptional() @IsString() @MaxLength(500) message?: string;
}

export class RespondDto {
  @IsIn(['ACCEPTED', 'DECLINED']) decision: 'ACCEPTED' | 'DECLINED';
}

export class DiscoverableDto {
  @IsBoolean() discoverable: boolean;
}

export class PublicScopeDto {
  @IsBoolean() cvSkills: boolean;
  @IsBoolean() education: boolean;
  @IsBoolean() experience: boolean;
  @IsBoolean() certifications: boolean;
}

export class PublicProfileDto {
  @IsBoolean() enabled: boolean;
  /** Link lifetime in days; 0 = until turned off. Omitted = keep the current expiry. */
  @IsOptional() @IsIn([0, 7, 30, 90]) expiresInDays?: number;
  @IsOptional() @ValidateNested() @Type(() => PublicScopeDto) scope?: PublicScopeDto;
  /** New link; the old one stops working at once. */
  @IsOptional() @IsBoolean() regenerate?: boolean;
}

export class AnalyzeJobDto {
  @IsString() @MaxLength(200) title: string;
  @IsString() @MaxLength(20000) description: string;
  @IsOptional() @IsString() @MaxLength(20000) requirements?: string;
}

export class TalentKeywordQuery {
  /** Keyword, job title, profession, skill or tool, in Vietnamese (with or without accents) or English. */
  @IsString() @MinLength(2) @MaxLength(120) q!: string;
}
