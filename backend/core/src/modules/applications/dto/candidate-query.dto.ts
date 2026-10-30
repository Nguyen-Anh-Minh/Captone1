import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class CandidateQuery {
  @IsOptional() @IsIn(['matchScore', 'appliedAt']) sort?: 'matchScore' | 'appliedAt';
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(100) minScore?: number;
  @IsOptional() @IsString() status?: string;
}
