import { IsEmail, IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

/** 6-digit code from the e-mail (OTP, migration 0044). */
export class VerifyEmailCodeDto {
  @IsEmail() @MaxLength(255) email: string;
  @IsString() @Matches(/^\s*\d{6}\s*$/, { message: 'Mã xác nhận gồm 6 chữ số.' }) code: string;
}

export class VerifyEmailDto {
  @IsString() @IsNotEmpty() @MaxLength(200) token: string;
}

export class ResendVerificationDto {
  @IsEmail() email: string;
}
