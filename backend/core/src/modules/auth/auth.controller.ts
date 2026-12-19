import { Body, Controller, Get, HttpCode, Ip, Post } from '@nestjs/common';
import { AuthUser, CurrentUser, Public } from '../../common/auth';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { GoogleLoginDto } from './dto/google-login.dto';
import { LoginDto } from './dto/login.dto';
import { googleClientId } from './google-token.verifier';
import { RefreshDto } from './dto/refresh.dto';
import { ForgotPasswordDto, ResetPasswordCodeDto, ResetPasswordDto } from './dto/password-reset.dto';
import { RegisterDto } from './dto/register.dto';
import { ResendVerificationDto, VerifyEmailCodeDto, VerifyEmailDto } from './dto/verify-email.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService, private readonly users: UsersService) {}

  @Public() @Post('register')
  register(@Body() dto: RegisterDto) { return this.auth.register(dto); }

  @Public() @Post('login') @HttpCode(200)
  login(@Body() dto: LoginDto, @Ip() ip: string) { return this.auth.login(dto, ip); }

  /** ST-22: token from the e-mailed link. */
  @Public() @Post('verify-email') @HttpCode(204)
  async verifyEmail(@Body() dto: VerifyEmailDto) { await this.auth.verifyEmail(dto.token); }

  /** OTP: e-mail + 6-digit code (registration screen). 400 with the number of tries left on a wrong code. */
  @Public() @Post('verify-email-code') @HttpCode(204)
  async verifyEmailCode(@Body() dto: VerifyEmailCodeDto) { await this.auth.verifyEmailCode(dto.email, dto.code); }

  /** Always 204, whether or not the email exists (no account enumeration). */
  @Public() @Post('resend-verification') @HttpCode(204)
  async resendVerification(@Body() dto: ResendVerificationDto, @Ip() ip: string) { await this.auth.resendVerification(dto.email, ip); }

  /** ST-23: always 204 (no account enumeration); the link is e-mailed when the account can use it. */
  @Public() @Post('forgot-password') @HttpCode(204)
  async forgotPassword(@Body() dto: ForgotPasswordDto, @Ip() ip: string) { await this.auth.requestPasswordReset(dto.email, ip); }

  /** ST-23: one-time token from the link + new password; every session of the account is signed out. */
  @Public() @Post('reset-password') @HttpCode(204)
  async resetPassword(@Body() dto: ResetPasswordDto) { await this.auth.resetPassword(dto.token, dto.password); }

  /** OTP: e-mail + 6-digit code + new password; every session of the account is signed out. */
  @Public() @Post('reset-password-code') @HttpCode(204)
  async resetPasswordCode(@Body() dto: ResetPasswordCodeDto) { await this.auth.resetPasswordWithCode(dto.email, dto.code, dto.password); }

  @Public() @Post('refresh') @HttpCode(200)
  refresh(@Body() dto: RefreshDto) { return this.auth.refresh(dto.refreshToken); }

  @Post('logout') @HttpCode(204)
  async logout(@Body() dto: RefreshDto) { await this.auth.logout(dto.refreshToken); }

  /** Which sign-in providers are on, read at runtime (the web needs the Google client ID; it is public by design). */
  @Public() @Get('providers')
  providers() { return { googleClientId: googleClientId() || null }; }

  /** "Đăng nhập với Google": ID token from the Google popup → our session (no OTP: Google verified the email). */
  @Public() @Post('google') @HttpCode(200)
  google(@Body() dto: GoogleLoginDto) { return this.auth.loginWithGoogle(dto.credential); }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.users.findMe(user.id);
  }
}
