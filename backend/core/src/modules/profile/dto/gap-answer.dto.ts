import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export const GAP_KINDS = ['SKILL', 'QUALIFICATION'] as const;
export const GAP_ANSWERS = ['HAVE', 'LEARNING', 'NO'] as const;
export type GapKind = (typeof GAP_KINDS)[number];
export type GapAnswer = (typeof GAP_ANSWERS)[number];

export class SaveGapAnswerDto {
  @IsIn(GAP_KINDS) kind: GapKind;
  /** The skill or qualification name exactly as the match explanation shows it. */
  @IsString() @IsNotEmpty() @MaxLength(200) item: string;
  @IsIn(GAP_ANSWERS) answer: GapAnswer;
  @IsOptional() @IsString() @MaxLength(300) note?: string | null;
}

export class DeleteGapAnswerQuery {
  @IsIn(GAP_KINDS) kind: GapKind;
  @IsString() @IsNotEmpty() @MaxLength(200) item: string;
}
