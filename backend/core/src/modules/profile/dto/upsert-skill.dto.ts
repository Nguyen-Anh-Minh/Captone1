import { IsInt, IsNumber, IsOptional, Max, Min } from 'class-validator';

export class UpsertSkillDto {
  @IsInt() @Min(1) @Max(5) proficiency: number;
  @IsOptional() @IsNumber() @Min(0) @Max(50) years?: number;
}
