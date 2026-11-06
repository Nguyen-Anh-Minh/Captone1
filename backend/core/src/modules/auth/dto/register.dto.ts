import { IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @IsEmail() email: string;
  @IsString() @MinLength(8) @MaxLength(72) password: string;
  @IsString() @IsNotEmpty() @MaxLength(150) fullName: string;
  @IsIn(['STUDENT', 'BUSINESS']) role: 'STUDENT' | 'BUSINESS';
  /** BUSINESS only; the account's full name is used when omitted. */
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(200) companyName?: string;
}
