import { IsEmail, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class ForgotPasswordDto {
  @IsEmail() @MaxLength(255) email: string;
}

/** Same password rule as registration (RegisterDto). */
export class ResetPasswordDto {
  @IsString() @IsNotEmpty() @MaxLength(200) token: string;
  @IsString() @MinLength(8) @MaxLength(72) password: string;
}
