import { Body, Controller, Get, HttpCode, Ip, Post } from '@nestjs/common';
import { AuthUser, CurrentUser, Public } from '../../common/auth';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { RegisterDto } from './dto/register.dto';
import { ResendVerificationDto, VerifyEmailDto } from './dto/verify-email.dto';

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

  /** Always 204, whether or not the email exists (no account enumeration). */
  @Public() @Post('resend-verification') @HttpCode(204)
  async resendVerification(@Body() dto: ResendVerificationDto) { await this.auth.resendVerification(dto.email); }

  @Public() @Post('refresh') @HttpCode(200)
  refresh(@Body() dto: RefreshDto) { return this.auth.refresh(dto.refreshToken); }

  @Post('logout') @HttpCode(204)
  async logout(@Body() dto: RefreshDto) { await this.auth.logout(dto.refreshToken); }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.users.findSummary(user.id);
  }
}
