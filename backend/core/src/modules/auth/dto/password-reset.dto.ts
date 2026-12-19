import { IsEmail, IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';
import { IsAcceptablePassword } from '../domain/password-policy';

/** Forgot-password with the 6-digit code from the e-mail (OTP, migration 0044). */
export class ResetPasswordCodeDto {
  @IsEmail() @MaxLength(255) email: string;
  @IsString() @Matches(/^\s*\d{6}\s*$/, { message: 'Mã xác nhận gồm 6 chữ số.' }) code: string;
  @IsString() @IsAcceptablePassword() password: string;
}

export class ForgotPasswordDto {
  @IsEmail() @MaxLength(255) email: string;
}

/** Same password rule as registration (RegisterDto). */
export class ResetPasswordDto {
  @IsString() @IsNotEmpty() @MaxLength(200) token: string;
  @IsString() @IsAcceptablePassword() password: string;
}
