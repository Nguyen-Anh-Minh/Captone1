import {
  BadRequestException, ForbiddenException, HttpException, HttpStatus, Inject, Injectable, Logger, Optional, UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'crypto';
import { DataSource, EntityManager, IsNull, MoreThan, Repository } from 'typeorm';
import { MailService } from '../../infrastructure/mail/mail.service';
import { COUNTER_STORE, MemoryCounterStore, type CounterStore } from '../../infrastructure/rate-limit/counter-store';
import { Company } from '../companies/entities/company.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { StudentProfile } from '../profile/entities/student-profile.entity';
import { ROLE_IDS, RoleCode, roleFromId, User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AccountStateService } from './account-state.service';
import { LoginThrottle } from './domain/login-throttle';
import { EmailRequestThrottle } from './domain/email-throttle';
import { EmailDomainChecker } from './email-domain.checker';
import { GoogleTokenVerifier } from './google-token.verifier';
import { accountExistsEmail, codeEmail } from './domain/code-email';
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
/** OTP (migration 0044): the 6-digit code in the e-mail lives 15 minutes and allows 5 wrong tries, then is void. */
export const CODE_TTL_MS = 15 * 60_000;
export const MAX_CODE_ATTEMPTS = 5;
const CODE_INVALID = 'Mã xác nhận không đúng hoặc đã hết hạn. Hãy yêu cầu mã mới.';

/** Hash of a code, bound to the account and purpose (a code of one account never matches another). */
export const codeHash = (userId: string, purpose: AuthTokenPurpose, code: string) => sha256(`${userId}:${purpose}:${code}`);
const sameHash = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/**
 * Login is refused until the email is verified. On by default (audit item 3): only an explicit
 * REQUIRE_EMAIL_VERIFICATION=false (local dev, automated e2e runs without a mailbox) turns it off.
 */
export const verificationRequired = () => process.env.REQUIRE_EMAIL_VERIFICATION?.trim().toLowerCase() !== 'false';

/**
 * A revoked refresh token presented again after this grace period means it was copied (audit item 5): every session of
 * the account is revoked. Within the grace period it is most likely two tabs refreshing at the same moment with the
 * same cookie, so the request is only refused.
 */
export const REFRESH_REUSE_GRACE_MS = 30_000;

@Injectable()
export class AuthService {
  private readonly throttle: LoginThrottle;
  /** F-10: forgot-password, resend-verification and the "account exists" notice are limited per address and per IP. */
  private readonly mailThrottle: EmailRequestThrottle;
  private readonly log = new Logger(AuthService.name);

  constructor(
    private readonly ds: DataSource,
    private readonly jwt: JwtService,
    private readonly users: UsersService,
    private readonly mail: MailService,
    @InjectRepository(RefreshToken) private readonly tokens: Repository<RefreshToken>,
    @InjectRepository(AuthToken) private readonly authTokens: Repository<AuthToken>,
    private readonly accounts: AccountStateService,
    @Optional() private readonly domains?: EmailDomainChecker,
    @Optional() private readonly notifications?: NotificationsService,
    @Optional() private readonly google?: GoogleTokenVerifier,
    @Optional() @Inject(COUNTER_STORE) counters?: CounterStore,
  ) {
    const store = counters ?? new MemoryCounterStore();
    this.throttle = new LoginThrottle(store);
    this.mailThrottle = new EmailRequestThrottle(store);
  }

  /**
   * ST-01 / HR-01. Students are ACTIVE at once; an employer account and its company stay PENDING
   * until an Admin approves them (PATCH /admin/users/:id/status APPROVE also verifies the company).
   * A verification link is e-mailed to every new account (ST-22).
   *
   * No account enumeration (audit item 2): an address that already has an account gets the same answer as a new one
   * (no id, same fields, same bcrypt work), and the mailbox owner is told by e-mail instead: an unverified account gets
   * a fresh verification code, a verified one a notice with the sign-in and password-reset links.
   */
  async register(dto: RegisterDto, ip = '') {
    const email = dto.email.trim().toLowerCase();
    const role = dto.role as RoleCode;
    await this.domains?.assertDeliverable(email);
    const existing = await this.users.findCredentials(email);
    if (existing) return this.registerExisting(existing, role, ip, dto.password);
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
    const mailSent = await this.sendVerificationMail(user, token);
    if (role === RoleCode.BUSINESS) {
      await this.notifications?.notifyAdmins({
        type: 'ADMIN_COMPANY_PENDING', title: 'Doanh nghiệp mới chờ xác minh',
        body: `${dto.companyName?.trim() || user.fullName} vừa đăng ký tài khoản nhà tuyển dụng.`, link: '/admin/companies',
        dedupeKey: `admin-company-pending:${user.id}`,
      });
    }
    return { status: user.status, emailVerified: false, mailSent };
  }

  /** The look-alike answer for an address that is already registered (see register). */
  private async registerExisting(existing: User, role: RoleCode, ip: string, password: string) {
    await bcrypt.hash(password, 10); // same cost as creating an account, so the response time does not tell
    let mailSent = true;
    if (!existing.deletedAt && existing.status !== 'LOCKED' && (await this.mailThrottle.allow(existing.email, ip))) {
      mailSent = existing.emailVerifiedAt ? await this.sendAccountExistsMail(existing) : await this.reissueVerification(existing);
    }
    return { status: role === RoleCode.BUSINESS ? 'PENDING' : 'ACTIVE', emailVerified: false, mailSent };
  }

  async login(dto: LoginDto, ip = '') {
    const email = dto.email.trim().toLowerCase();
    const wait = await this.throttle.retryAfterMs(email, ip);
    if (wait > 0) {
      throw new HttpException(`Bạn đã nhập sai quá nhiều lần. Thử lại sau ${Math.ceil(wait / 60_000)} phút.`, HttpStatus.TOO_MANY_REQUESTS);
    }
    const user = await this.users.findCredentials(email);
    // Same message for unknown email and wrong password (no account enumeration).
    // A soft-deleted account answers like an unknown one.
    if (!user?.passwordHash || user.deletedAt || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      await this.throttle.recordFailure(email, ip);
      throw new UnauthorizedException('Invalid email or password');
    }
    await this.throttle.recordSuccess(email);
    if (user.status === 'LOCKED') throw new ForbiddenException('Account is locked');
    if (verificationRequired() && !user.emailVerifiedAt) throw new ForbiddenException('Email is not verified');
    if (user.status === 'PENDING') throw new ForbiddenException('Account is waiting for approval');
    await this.users.touchLastLogin(user.id);
    return this.issueTokens(user.id, roleFromId(user.roleId));
  }

  /**
   * "Đăng nhập với Google": Google already verified the address, so no OTP step. An existing account (any role) signs
   * in and is marked verified; an unknown address becomes a STUDENT account with no password (it can set one later
   * through "Quên mật khẩu"). Locked, deleted or still-pending accounts are refused like a password login.
   */
  async loginWithGoogle(credential: string) {
    if (!this.google) throw new BadRequestException('Đăng nhập Google chưa được cấu hình.');
    const id = await this.google.verify(credential);
    let user = await this.users.findCredentials(id.email);
    if (user?.deletedAt) throw new UnauthorizedException('Invalid email or password');
    if (!user) {
      user = await this.ds.transaction(async (em) => {
        const saved = await em.getRepository(User).save(em.getRepository(User).create({
          email: id.email, passwordHash: null, roleId: ROLE_IDS[RoleCode.STUDENT],
          fullName: (id.name || id.email.split('@')[0]).slice(0, 120), status: 'ACTIVE', emailVerifiedAt: new Date(),
        }));
        await em.getRepository(StudentProfile).insert({ userId: saved.id });
        return saved;
      });
      this.log.log(`Google sign-up: new student account ${user.id}`);
    } else if (!user.emailVerifiedAt) {
      const userId = user.id;
      await this.ds.transaction((em) => em.getRepository(User).update({ id: userId, emailVerifiedAt: IsNull() }, { emailVerifiedAt: new Date() }));
    }
    if (user.status === 'LOCKED') throw new ForbiddenException('Account is locked');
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

  /** OTP version of verifyEmail: the 6-digit code from the e-mail (registration screen). */
  async verifyEmailCode(rawEmail: string, code: string) {
    const user = await this.users.findByEmail(rawEmail.trim().toLowerCase());
    if (!user || user.status === 'LOCKED') throw new BadRequestException(CODE_INVALID);
    if (user.emailVerifiedAt) return;
    const row = await this.checkCode(user.id, 'EMAIL_VERIFY', code);
    const now = new Date();
    await this.ds.transaction(async (em) => {
      const used = await em.getRepository(AuthToken).update({ id: row.id, usedAt: IsNull() }, { usedAt: now });
      if (!used.affected) throw new BadRequestException(CODE_INVALID);
      await em.getRepository(User).update({ id: user.id, emailVerifiedAt: IsNull() }, { emailVerifiedAt: now });
    });
  }

  /** OTP version of resetPassword: e-mail + 6-digit code + new password; signs the account out everywhere. */
  async resetPasswordWithCode(rawEmail: string, code: string, password: string): Promise<void> {
    const user = await this.users.findCredentials(rawEmail.trim().toLowerCase());
    if (!user || user.deletedAt || user.status === 'LOCKED') throw new BadRequestException(CODE_INVALID);
    const row = await this.checkCode(user.id, 'PASSWORD_RESET', code);
    const hash = await bcrypt.hash(password, 10);
    await this.ds.transaction(async (em) => {
      const used = await em.getRepository(AuthToken).update({ id: row.id, usedAt: IsNull() }, { usedAt: new Date() });
      if (!used.affected) throw new BadRequestException(CODE_INVALID);
      await em.getRepository(User).update(user.id, { passwordHash: hash });
    });
    await this.revokeAll(user.id);
  }

  /**
   * The newest unused, unexpired code of that purpose. A wrong code counts one attempt; at MAX_CODE_ATTEMPTS the
   * code is void (a new one must be requested). Same message whatever went wrong.
   */
  private async checkCode(userId: string, purpose: AuthTokenPurpose, code: string): Promise<AuthToken> {
    const row = await this.authTokens.findOne({
      where: { userId, purpose, usedAt: IsNull(), codeExpiresAt: MoreThan(new Date()) }, order: { createdAt: 'DESC' },
    });
    if (!row?.codeHash || row.attempts >= MAX_CODE_ATTEMPTS) throw new BadRequestException(CODE_INVALID);
    if (!sameHash(row.codeHash, codeHash(userId, purpose, code.trim()))) {
      const attempts = row.attempts + 1;
      await this.authTokens.update(row.id, attempts >= MAX_CODE_ATTEMPTS ? { attempts, usedAt: new Date() } : { attempts });
      const left = MAX_CODE_ATTEMPTS - attempts;
      throw new BadRequestException(left > 0 ? `Mã xác nhận không đúng. Bạn còn ${left} lần thử.` : CODE_INVALID);
    }
    return row;
  }

  /**
   * Sends a fresh link and voids the previous ones. Always succeeds from the caller's view,
   * so the endpoint does not reveal which emails are registered.
   */
  async resendVerification(rawEmail: string, ip = '') {
    const email = rawEmail.trim().toLowerCase();
    if (!(await this.mailThrottle.allow(email, ip))) return;
    const user = await this.users.findByEmail(email);
    if (!user || user.emailVerifiedAt || user.status === 'LOCKED') return;
    await this.reissueVerification(user);
  }

  /** Voids the earlier verification links/codes of the account and e-mails a new one. */
  private async reissueVerification(user: Pick<User, 'id' | 'email' | 'fullName'>): Promise<boolean> {
    const token = await this.ds.transaction(async (em) => {
      await em.getRepository(AuthToken).update(
        { userId: user.id, purpose: 'EMAIL_VERIFY', usedAt: IsNull() },
        { usedAt: new Date() },
      );
      return this.newEmailToken(em, user.id);
    });
    return this.sendVerificationMail(user, token);
  }

  private sendAccountExistsMail(user: Pick<User, 'email' | 'fullName'>): Promise<boolean> {
    const base = process.env.APP_WEB_URL ?? 'http://localhost:3000';
    return this.deliver(accountExistsEmail({ to: user.email, name: user.fullName, loginUrl: `${base}/login`, resetUrl: `${base}/forgot-password` }));
  }

  /**
   * Refresh-token rotation: the old token is revoked, a new pair is issued.
   * Reuse detection (audit item 5): a token that was already revoked and is presented again after
   * REFRESH_REUSE_GRACE_MS was most likely copied, so every session of the account is revoked.
   */
  async refresh(refreshToken: string) {
    const row = await this.tokens.findOne({ where: { tokenHash: sha256(refreshToken) } });
    if (row?.revokedAt) {
      if (Date.now() - row.revokedAt.getTime() > REFRESH_REUSE_GRACE_MS) {
        this.log.warn(`Revoked refresh token reused for user ${row.userId}: every session revoked`);
        await this.revokeAll(row.userId);
      }
      throw new UnauthorizedException('Refresh token invalid');
    }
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
    if (!(await this.mailThrottle.allow(email, ip))) return;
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
    const issued = await this.ds.transaction(async (em) => {
      await em.getRepository(AuthToken).update({ userId, purpose: 'PASSWORD_RESET', usedAt: IsNull() }, { usedAt: new Date() });
      return this.newEmailToken(em, userId, 'PASSWORD_RESET', RESET_TOKEN_TTL_MS);
    });
    const base = process.env.APP_WEB_URL ?? 'http://localhost:3000';
    await this.deliver(codeEmail({
      to: user.email, name: user.fullName, code: issued.code, purpose: 'PASSWORD_RESET',
      link: `${base}/reset-password?token=${encodeURIComponent(issued.token)}`,
    }));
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

  /**
   * Stores only hashes; the raw link token and the 6-digit code leave the server once, in the e-mail.
   * The link keeps its TTL; the code lives CODE_TTL_MS (shorter: 10^6 possibilities, 5 tries).
   */
  private async newEmailToken(
    em: EntityManager, userId: string, purpose: AuthTokenPurpose = 'EMAIL_VERIFY', ttlMs = EMAIL_TOKEN_TTL_MS,
  ): Promise<{ token: string; code: string }> {
    const token = randomBytes(32).toString('base64url');
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await em.getRepository(AuthToken).insert({
      userId,
      purpose,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + ttlMs),
      codeHash: codeHash(userId, purpose, code),
      codeExpiresAt: new Date(Date.now() + Math.min(ttlMs, CODE_TTL_MS)),
      attempts: 0,
    });
    return { token, code };
  }

  private async sendVerificationMail(user: Pick<User, 'email' | 'fullName'>, issued: { token: string; code: string }): Promise<boolean> {
    const base = process.env.APP_WEB_URL ?? 'http://localhost:3000';
    return this.deliver(codeEmail({
      to: user.email, name: user.fullName, code: issued.code, purpose: 'EMAIL_VERIFY',
      link: `${base}/verify-email?token=${encodeURIComponent(issued.token)}&email=${encodeURIComponent(user.email)}`,
    }));
  }

  /** A mail that cannot be sent never breaks the request (the user can ask again); false is returned instead. */
  private async deliver(message: Parameters<MailService['send']>[0]): Promise<boolean> {
    try {
      await this.mail.send(message);
      return true;
    } catch (e) {
      this.log.warn(`E-mail "${message.subject}" not sent: ${(e as Error).message}`);
      return false;
    }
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
