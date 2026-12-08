import { IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export const AI_MODEL_PURPOSES = ['CV_PARSE', 'CV_HIGHLIGHTS', 'ASSISTANT', 'ASSESSMENT', 'LEARNING_PLAN', 'MATCHING', 'OTHER'] as const;
export type AiModelPurpose = (typeof AI_MODEL_PURPOSES)[number];

/** Names only (letters, digits, . _ - : /; prompt versions also @): no URL with a key, no free text that could carry a secret. */
const NAME = /^[A-Za-z0-9][A-Za-z0-9._:/-]*$/;
/** Prompt versions as the AI Service logs them: "cv-highlights@2" (D-01). */
const PROMPT = /^[A-Za-z0-9][A-Za-z0-9._:/@-]*$/;

export class CreateAiModelDto {
  @IsString() @MinLength(2) @MaxLength(40) @Matches(NAME) provider: string;
  @IsString() @MinLength(1) @MaxLength(80) @Matches(NAME) model: string;
  @IsOptional() @IsString() @MaxLength(40) @Matches(NAME) modelVersion?: string;
  @IsOptional() @IsString() @MaxLength(60) @Matches(PROMPT) promptVersion?: string;
  @IsIn([...AI_MODEL_PURPOSES]) purpose: AiModelPurpose;
  @IsOptional() @IsString() @MaxLength(300) note?: string;
}
