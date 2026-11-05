import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class VerifyEmailDto {
  @IsString() @IsNotEmpty() @MaxLength(200) token: string;
}

export class ResendVerificationDto {
  @IsEmail() email: string;
}
