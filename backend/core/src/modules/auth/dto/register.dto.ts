import { IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { IsAcceptablePassword } from '../domain/password-policy';

export class RegisterDto {
  @IsEmail() email: string;
  @IsString() @IsAcceptablePassword() password: string;
  @IsString() @IsNotEmpty() @MaxLength(150) fullName: string;
  @IsIn(['STUDENT', 'BUSINESS']) role: 'STUDENT' | 'BUSINESS';
  /** BUSINESS only; the account's full name is used when omitted. */
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(200) companyName?: string;
}
