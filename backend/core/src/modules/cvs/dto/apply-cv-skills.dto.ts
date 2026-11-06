import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsNumber, IsOptional, Max, Min, ValidateNested } from 'class-validator';

export class ApplyCvSkillDto {
  @IsInt() @Min(1) skillId: number;
  @IsInt() @Min(1) @Max(5) proficiency: number;
  @IsOptional() @IsNumber() @Min(0) @Max(50) years?: number;
}

export class ApplyCvSkillsDto {
  @IsArray() @ArrayMaxSize(200) @ValidateNested({ each: true }) @Type(() => ApplyCvSkillDto)
  skills: ApplyCvSkillDto[];
}
