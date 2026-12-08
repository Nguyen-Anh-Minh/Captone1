import {
  BadRequestException, ConflictException, ForbiddenException, HttpException, HttpStatus, Injectable, UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { DataSource, EntityManager, IsNull, MoreThan, Repository } from 'typeorm';
import { MailService } from '../../infrastructure/mail/mail.service';
import { Company } from '../companies/entities/company.entity';
import { StudentProfile } from '../profile/entities/student-profile.entity';
import { ROLE_IDS, RoleCode, roleFromId, User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AccountStateService } from './account-state.service';
import { LoginThrottle } from './domain/login-throttle';
import { EmailRequestThrottle } from './domain/email-throttle';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { AuthToken, type AuthTokenPurpose } from './entities/auth-token.entity';
import { RefreshToken } from './entities/refresh-token.entity';

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/** P-03 (OPEN_DECISIONS §7): email verification links live 24 hours. */
export const EMAIL_TOKEN_TTL_MS = 24 * 3_600_000;
/** ST-23: a password reset link lives 1 hour and one is sent at most once a minute per account. */
export const RESET_TOKEN_TTL_MS = 3_600_000;
export const RESET_COOLDOWN_MS = 60_000;

/** Login is refused until the email is verified only when this flag is on (see .env.example). */
const verificationRequired = () => process.env.REQUIRE_EMAIL_VERIFICATION === 'true';

@Injectable()
export class AuthService {
  private readonly throttle = new LoginThrottle();
  /** F-10: forgot-password and resend-verification are limited per address and per IP (silent drop, still 204). */
  private readonly mailThrottle = new EmailRequestThrottle();

  constructor(
    private readonly ds: DataSource,
    private readonly jwt: JwtService,
    private readonly users: UsersService,
    private readonly mail: MailService,
    @InjectRepository(RefreshToken) private readonly tokens: Repository<RefreshToken>,
    @InjectRepository(AuthToken) private readonly authTokens: Repository<AuthToken>,
    private readonly accounts: AccountStateService,
  ) {}

  /**
   * ST-01 / HR-01. Students are ACTIVE at once; an employer account and its company stay PENDING
   * until an Admin approves them (PATCH /admin/users/:id/status APPROVE also verifies the company).
   * A verification link is e-mailed to every new account (ST-22).
   */
  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();
    if (await this.users.existsByEmail(email)) throw new ConflictException('Email already registered');
    const role = dto.role as RoleCode;
    const { user, token } = await this.ds.transaction(async (em) => {
      const saved = await em.getRepository(User).save(em.getRepository(User).create({
        email,
        passwordHash: await bcrypt.hash(dto.password, 10),
        roleId: ROLE_IDS[role],
        fullName: dto.fullName.trim(),
        status: role === RoleCode.BUSINESS ? 'PENDING' : 'ACTIVE',
        emailVerifiedAt: null,
      }));
      if (role === RoleCode.STUDENT) await em.getRepository(StudentProfile).insert({ userId: saved.id });
      if (role === RoleCode.BUSINESS) {
        const name = dto.companyName?.trim() || saved.fullName;
        const { identifiers } = await em.getRepository(Company).insert({ ownerUserId: saved.id, name, verificationStatus: 'PENDING' });
        // The registering account is the company's OWNER (company_members, migration 0038).
        await em.query("INSERT INTO company_members (user_id, company_id, role) VALUES (?, ?, 'OWNER')", [saved.id, identifiers[0].id]);
      }
      return { user: saved, token: await this.newEmailToken(em, saved.id) };
    });
    await this.sendVerificationMail(user, token);
    return { id: user.id, status: user.status, emailVerified: false };
  }

  async login(dto: LoginDto, ip = '') {
    const email = dto.email.trim().toLowerCase();
    const wait = this.throttle.retryAfterMs(email, ip);
    if (wait > 0) {
      throw new HttpException(`Bạn đã nhập sai quá nhiều lần. Thử lại sau ${Math.ceil(wait / 60_000)} phút.`, HttpStatus.TOO_MANY_REQUESTS);
    }
    const user = await this.users.findCredentials(email);
    // Same message for unknown email and wrong password (no account enumeration).
    // A soft-deleted account answers like an unknown one.
    if (!user?.passwordHash || user.deletedAt || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      this.throttle.recordFailure(email, ip);
      throw new UnauthorizedException('Invalid email or password');
    }
    this.throttle.recordSuccess(email);
    if (user.status === 'LOCKED') throw new ForbiddenException('Account is locked');
    if (verificationRequired() && !user.emailVerifiedAt) throw new ForbiddenException('Email is not verified');
    if (user.status === 'PENDING') throw new ForbiddenException('Account is waiting for approval');
    await this.users.touchLastLogin(user.id);
    return this.issueTokens(user.id, roleFromId(user.roleId));
  }

  /** ST-22: a valid, unused, unexpired link marks the email as verified. Links are single-use. */
  async verifyEmail(token: string) {
    const row = await this.authTokens.findOne({
      where: { tokenHash: sha256(token), purpose: 'EMAIL_VERIFY', usedAt: IsNull(), expiresAt: MoreThan(new Date()) },
    });
    if (!row) throw new BadRequestException('Verification link is invalid or has expired');
    const now = new Date();
    await this.ds.transaction(async (em) => {
      await em.getRepository(AuthToken).update(row.id, { usedAt: now });
      await em.getRepository(User).update({ id: row.userId, emailVerifiedAt: IsNull() }, { emailVerifiedAt: now });
    });
  }

  /**
   * Sends a fresh link and voids the previous ones. Always succeeds from the caller's view,
   * so the endpoint does not reveal which emails are registered.
   */
  async resendVerification(rawEmail: string, ip = '') {
    const email = rawEmail.trim().toLowerCase();
    if (!this.mailThrottle.allow(email, ip)) return;
    const user = await this.users.findByEmail(email);
    if (!user || user.emailVerifiedAt || user.status === 'LOCKED') return;
    const token = await this.ds.transaction(async (em) => {
      await em.getRepository(AuthToken).update(
        { userId: user.id, purpose: 'EMAIL_VERIFY', usedAt: IsNull() },
        { usedAt: new Date() },
      );
      return this.newEmailToken(em, user.id);
    });
    await this.sendVerificationMail(user, token);
  }

  /** Refresh-token rotation: the old token is revoked, a new pair is issued. */
  async refresh(refreshToken: string) {
    const row = await this.tokens.findOne({ where: { tokenHash: sha256(refreshToken), revokedAt: IsNull() } });
    if (!row || row.expiresAt < new Date()) throw new UnauthorizedException('Refresh token invalid');
    const user = await this.users.findState(row.userId);
    if (!user || user.status !== 'ACTIVE' || user.deletedAt) throw new UnauthorizedException('Account not active');
    await this.tokens.update(row.id, { revokedAt: new Date() });
    return this.issueTokens(user.id, roleFromId(user.roleId));
  }

  async logout(refreshToken: string) {
    await this.tokens.update({ tokenHash: sha256(refreshToken) }, { revokedAt: new Date() });
  }

  /** Called when an Admin locks an account (AD-03): existing sessions stop working at refresh. */
  async revokeAll(userId: string) {
    await this.tokens.update({ userId, revokedAt: IsNull() }, { revokedAt: new Date() });
    this.accounts.invalidate(userId);
  }

  /**
   * ST-23 "Quên mật khẩu". Always succeeds from the caller's view (no account enumeration). A link is sent only to an
   * existing, not deleted, not locked account, at most once per RESET_COOLDOWN_MS.
   */
  async requestPasswordReset(rawEmail: string, ip = ''): Promise<void> {
    const email = rawEmail.trim().toLowerCase();
    if (!this.mailThrottle.allow(email, ip)) return;
    const user = await this.users.findCredentials(email);
    if (!user || user.deletedAt || user.status === 'LOCKED') return;
    await this.sendPasswordReset(user.id);
  }

  /**
   * Same link, started by an Admin (MASTER PROMPT §22.4 "quy trình đặt lại mật khẩu an toàn"): the Admin never sees
   * or sets the password; the owner of the mailbox chooses it. Returns false when the cooldown is still running.
   */
  async sendPasswordReset(userId: string): Promise<boolean> {
    const recent = await this.authTokens.exist({
      where: { userId, purpose: 'PASSWORD_RESET', createdAt: MoreThan(new Date(Date.now() - RESET_COOLDOWN_MS)) },
    });
    if (recent) return false;
    const user = await this.users.findById(userId);
    if (!user) return false;
    const token = await this.ds.transaction(async (em) => {
      await em.getRepository(AuthToken).update({ userId, purpose: 'PASSWORD_RESET', usedAt: IsNull() }, { usedAt: new Date() });
      return this.newEmailToken(em, userId, 'PASSWORD_RESET', RESET_TOKEN_TTL_MS);
    });
    const base = process.env.APP_WEB_URL ?? 'http://localhost:3000';
    await this.mail.send({
      to: user.email,
      subject: 'Đặt lại mật khẩu Smart Career',
      text: `Chào ${user.fullName},\n\nBấm vào liên kết sau để đặt mật khẩu mới (hiệu lực 1 giờ, dùng một lần):\n` +
        `${base}/reset-password?token=${encodeURIComponent(token)}\n\nNếu bạn không yêu cầu, hãy bỏ qua email này.`,
    });
    return true;
  }

  /** A valid, unused, unexpired reset link sets the new password and signs the account out everywhere. */
  async resetPassword(token: string, password: string): Promise<void> {
    const row = await this.authTokens.findOne({
      where: { tokenHash: sha256(token), purpose: 'PASSWORD_RESET', usedAt: IsNull(), expiresAt: MoreThan(new Date()) },
    });
    if (!row) throw new BadRequestException('Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn');
    const user = await this.users.findState(row.userId);
    if (!user || user.deletedAt) throw new BadRequestException('Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn');
    const hash = await bcrypt.hash(password, 10);
    await this.ds.transaction(async (em) => {
      // Conditional on used_at IS NULL: two concurrent submissions of the same link cannot both win.
      const used = await em.getRepository(AuthToken).update({ id: row.id, usedAt: IsNull() }, { usedAt: new Date() });
      if (!used.affected) throw new BadRequestException('Liên kết đặt lại mật khẩu đã được sử dụng');
      await em.getRepository(User).update(row.userId, { passwordHash: hash });
    });
    await this.revokeAll(row.userId);
  }

  /** Stores only the hash; the raw token leaves the server once, in the e-mail link. */
  private async newEmailToken(
    em: EntityManager, userId: string, purpose: AuthTokenPurpose = 'EMAIL_VERIFY', ttlMs = EMAIL_TOKEN_TTL_MS,
  ): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    await em.getRepository(AuthToken).insert({
      userId,
      purpose,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + ttlMs),
    });
    return token;
  }

  private async sendVerificationMail(user: Pick<User, 'email' | 'fullName'>, token: string) {
    const base = process.env.APP_WEB_URL ?? 'http://localhost:3000';
    const link = `${base}/verify-email?token=${encodeURIComponent(token)}`;
    await this.mail.send({
      to: user.email,
      subject: 'Xác thực email tài khoản Smart Career',
      text: `Chào ${user.fullName},\n\nBấm vào liên kết sau để xác thực email (hiệu lực 24 giờ):\n${link}\n\n` +
        'Nếu bạn không đăng ký tài khoản, hãy bỏ qua email này.',
    });
  }

  private async issueTokens(userId: string, role: RoleCode) {
    const accessToken = this.jwt.sign({ sub: userId, role }, {
      secret: process.env.JWT_ACCESS_SECRET,
      expiresIn: process.env.JWT_ACCESS_TTL ?? '15m',
    });
    const refreshToken = randomBytes(48).toString('base64url');
    const days = Number(process.env.JWT_REFRESH_TTL_DAYS ?? 7);
    await this.tokens.insert({
      userId,
      tokenHash: sha256(refreshToken),
      expiresAt: new Date(Date.now() + days * 86_400_000),
    });
    return { accessToken, refreshToken, role };
  }
}
