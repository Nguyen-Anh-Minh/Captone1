import { IsNotEmpty, IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';

export class CompanyDto {
  @IsString() @IsNotEmpty() @MaxLength(200) name: string;
  @IsOptional() @IsString() @MaxLength(120) industry?: string;
  @IsOptional() @IsString() @MaxLength(30) sizeRange?: string;
  @IsOptional() @IsString() @MaxLength(150) location?: string;
  @IsOptional() @IsUrl() @MaxLength(300) website?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsUrl() @MaxLength(500) logoUrl?: string;
}
