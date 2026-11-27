import { IsBoolean, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class InviteDto {
  @IsOptional() @IsString() @MaxLength(500) message?: string;
}

export class RespondDto {
  @IsIn(['ACCEPTED', 'DECLINED']) decision: 'ACCEPTED' | 'DECLINED';
}

export class DiscoverableDto {
  @IsBoolean() discoverable: boolean;
}

export class PublicProfileDto {
  @IsBoolean() enabled: boolean;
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
