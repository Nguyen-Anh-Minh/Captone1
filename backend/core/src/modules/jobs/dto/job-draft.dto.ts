import { IsInt, IsObject, IsOptional, Max, Min } from 'class-validator';

/** Wizard values as the form holds them (validated as a job only when the HR submits). */
export class JobDraftDto {
  @IsObject() values: Record<string, unknown>;
  @IsOptional() @IsInt() @Min(0) @Max(20) step?: number;
}
