import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsOptional, IsString, Matches, Min, ValidateNested } from 'class-validator';

export class StartAssessmentDto {
  @IsInt() @Min(1) skillId: number;
}

export class AssessmentAnswerDto {
  @IsInt() @Min(1) questionId: number;
  /** Option key ("A"–"D"); omitted or null = left blank. */
  @IsOptional() @IsString() @Matches(/^[A-Z]$/) answer?: string | null;
}

export class SubmitAssessmentDto {
  @IsArray() @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => AssessmentAnswerDto)
  answers: AssessmentAnswerDto[];
}

export class AssessmentHistoryQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) skillId?: number;
}
