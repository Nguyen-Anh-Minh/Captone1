import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CompanyDto {
  @IsString() @IsNotEmpty() @MaxLength(200) name: string;
  @IsOptional() @IsString() industry?: string;
  @IsOptional() @IsString() sizeRange?: string;
  @IsOptional() @IsString() location?: string;
  @IsOptional() @IsString() website?: string;
  @IsOptional() @IsString() description?: string;
}
