import { AccountStateService } from './account-state.service';
import { BadRequestException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { createHash } from 'crypto';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { MailService } from '../../infrastructure/mail/mail.service';
import { Company } from '../companies/entities/company.entity';
import { StudentProfile } from '../profile/entities/student-profile.entity';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AuthService, codeHash, EMAIL_TOKEN_TTL_MS, MAX_CODE_ATTEMPTS, REFRESH_REUSE_GRACE_MS } from './auth.service';
import { AuthToken } from './entities/auth-token.entity';
import { RefreshToken } from './entities/refresh-token.entity';

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

describe('AuthService', () => {
  let users: jest.Mocked<Pick<UsersService, 'existsByEmail' | 'findCredentials' | 'findById' | 'findByEmail' | 'touchLastLogin' | 'findState'>>;
  let tokens: jest.Mocked<Pick<Repository<RefreshToken>, 'findOne' | 'update' | 'insert'>>;
  let authTokens: jest.Mocked<Pick<Repository<AuthToken>, 'findOne' | 'update'>>;
  let mail: { send: jest.Mock };
  /** Repositories handed out inside ds.transaction, keyed by entity. */
  let emQuery: jest.Mock;
  let txRepos: Map<unknown, { save: jest.Mock; create: jest.Mock; insert: jest.Mock; update: jest.Mock }>;
  let service: AuthService;
  let passwordHash: string;

  const user = (status: User['status'], emailVerifiedAt: Date | null = new Date()) =>
    ({ id: 'u1', roleId: 1, status, emailVerifiedAt, passwordHash, email: 'a@x.com', fullName: 'An' } as User);
  const repo = (entity: unknown) => txRepos.get(entity)!;

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET = 'test-secret';
    passwordHash = await bcrypt.hash('Correct#123', 4);
  });

  beforeEach(() => {
    delete process.env.REQUIRE_EMAIL_VERIFICATION;
    users = {
      existsByEmail: jest.fn(),
      findCredentials: jest.fn(),
      findById: jest.fn(),
      findByEmail: jest.fn(),
      touchLastLogin: jest.fn(),
      findState: jest.fn(),
    };
    tokens = { findOne: jest.fn(), update: jest.fn(), insert: jest.fn() };
    authTokens = { findOne: jest.fn(), update: jest.fn() };
    mail = { send: jest.fn() };
    txRepos = new Map(
      [User, StudentProfile, Company, AuthToken].map((e) => [e, {
        create: jest.fn((v) => v),
        save: jest.fn(async (v) => ({ id: 'new-user', ...v })),
        insert: jest.fn().mockResolvedValue({ identifiers: [{ id: 'new-company' }] }),
        update: jest.fn(),
      }]),
    );
    emQuery = jest.fn();
    const em = { getRepository: (e: unknown) => txRepos.get(e), query: emQuery } as unknown as EntityManager;
    const ds = { transaction: (fn: (m: EntityManager) => unknown) => fn(em) } as unknown as DataSource;
    service = new AuthService(
      ds,
      new JwtService(),
      users as unknown as UsersService,
      mail as unknown as MailService,
      tokens as unknown as Repository<RefreshToken>,
      authTokens as unknown as Repository<AuthToken>,
      { invalidate: jest.fn() } as unknown as AccountStateService,
    );
  });

  describe('register', () => {
    const base = { email: 'A@x.com ', password: 'Correct#123', fullName: ' An ' };

    describe('an address that already has an account (no enumeration, audit item 2)', () => {
      it('answers like a new account, creates nothing and e-mails the owner a notice', async () => {
        users.findCredentials.mockResolvedValue(user('ACTIVE'));
        const out = await service.register({ ...base, role: 'STUDENT' });
        expect(out).toEqual({ status: 'ACTIVE', emailVerified: false, mailSent: true });
        expect(users.findCredentials).toHaveBeenCalledWith('a@x.com');
        expect(repo(User).save).not.toHaveBeenCalled();
        const sent = mail.send.mock.calls[0][0] as { to: string; subject: string; text: string };
        expect(sent.to).toBe('a@x.com');
        expect(sent.subject).toMatch(/đã có tài khoản/);
        expect(sent.text).toMatch(/\/forgot-password/);
      });

      it('an unverified account gets a fresh verification code instead', async () => {
        users.findCredentials.mockResolvedValue(user('ACTIVE', null));
        await service.register({ ...base, role: 'STUDENT' });
        expect(repo(AuthToken).insert).toHaveBeenCalledWith(expect.objectContaining({ purpose: 'EMAIL_VERIFY', userId: 'u1' }));
        expect((mail.send.mock.calls[0][0] as { subject: string }).subject).toMatch(/xác minh/);
      });

      it('a deleted or locked account gets no mail, and the answer is still the same', async () => {
        users.findCredentials.mockResolvedValueOnce({ ...user('ACTIVE'), deletedAt: new Date() } as User)
          .mockResolvedValueOnce(user('LOCKED'));
        await expect(service.register({ ...base, role: 'BUSINESS' })).resolves.toEqual({ status: 'PENDING', emailVerified: false, mailSent: true });
        await expect(service.register({ ...base, role: 'STUDENT' })).resolves.toEqual({ status: 'ACTIVE', emailVerified: false, mailSent: true });
        expect(mail.send).not.toHaveBeenCalled();
      });

      it('the notice is rate limited like the other e-mail endpoints', async () => {
        users.findCredentials.mockResolvedValue(user('ACTIVE'));
        for (let i = 0; i < 5; i++) await service.register({ ...base, role: 'STUDENT' }, '1.1.1.1');
        expect(mail.send).toHaveBeenCalledTimes(3);
      });
    });

    it('creates an ACTIVE student with a profile and an unverified email', async () => {
            const out = await service.register({ ...base, role: 'STUDENT' });
      expect(out).toEqual({ status: 'ACTIVE', emailVerified: false, mailSent: true }); // no id: same shape as an existing address
      expect(repo(StudentProfile).insert).toHaveBeenCalledWith({ userId: 'new-user' });
      expect(repo(Company).insert).not.toHaveBeenCalled();
    });

    it('keeps an employer and its company PENDING until an Admin approves', async () => {
            const out = await service.register({ ...base, role: 'BUSINESS', companyName: ' FPT Software ' });
      expect(out.status).toBe('PENDING');
      expect(repo(Company).insert).toHaveBeenCalledWith({
        ownerUserId: 'new-user', name: 'FPT Software', verificationStatus: 'PENDING',
      });
      // The registering account is the company's OWNER (company_members, 0038).
      expect(emQuery).toHaveBeenCalledWith(expect.stringMatching(/INSERT INTO company_members .*'OWNER'/), ['new-user', 'new-company']);
    });

    it('names the company after the account when companyName is omitted', async () => {
            await service.register({ ...base, role: 'BUSINESS' });
      expect(repo(Company).insert).toHaveBeenCalledWith(expect.objectContaining({ name: 'An' }));
    });

    it('stores only the hash of a 24 h verification token and e-mails the raw link', async () => {
            const before = Date.now();
      await service.register({ ...base, role: 'STUDENT' });
      const stored = repo(AuthToken).insert.mock.calls[0][0] as AuthToken;
      expect(stored.purpose).toBe('EMAIL_VERIFY');
      expect(stored.expiresAt.getTime()).toBeGreaterThanOrEqual(before + EMAIL_TOKEN_TTL_MS);
      const { to, text } = mail.send.mock.calls[0][0] as { to: string; text: string };
      expect(to).toBe('a@x.com');
      const raw = decodeURIComponent(/token=([^\s&]+)/.exec(text)![1]);
      expect(stored.tokenHash).toBe(sha256(raw));
      expect(stored.tokenHash).not.toBe(raw);
    });
  });

  describe('login', () => {
    it('uses the same error for unknown email and wrong password', async () => {
      users.findCredentials.mockResolvedValueOnce(null).mockResolvedValueOnce(user('ACTIVE'));
      await expect(service.login({ email: 'no@x.com', password: 'x' })).rejects.toThrow('Invalid email or password');
      await expect(service.login({ email: 'a@x.com', password: 'wrong' })).rejects.toThrow('Invalid email or password');
    });

    it('blocks LOCKED and PENDING accounts', async () => {
      users.findCredentials.mockResolvedValueOnce(user('LOCKED')).mockResolvedValueOnce(user('PENDING'));
      await expect(service.login({ email: 'a@x.com', password: 'Correct#123' })).rejects.toThrow('Account is locked');
      await expect(service.login({ email: 'a@x.com', password: 'Correct#123' }))
        .rejects.toThrow('Account is waiting for approval');
    });

    it('refuses an unverified email by default; only REQUIRE_EMAIL_VERIFICATION=false lets it in (audit item 3)', async () => {
      users.findCredentials.mockResolvedValue(user('ACTIVE', null));
      await expect(service.login({ email: 'a@x.com', password: 'Correct#123' }))
        .rejects.toThrow(new ForbiddenException('Email is not verified'));
      process.env.REQUIRE_EMAIL_VERIFICATION = 'true';
      await expect(service.login({ email: 'a@x.com', password: 'Correct#123' }))
        .rejects.toThrow(new ForbiddenException('Email is not verified'));
      process.env.REQUIRE_EMAIL_VERIFICATION = 'false';
      await expect(service.login({ email: 'a@x.com', password: 'Correct#123' })).resolves.toHaveProperty('accessToken');
    });

    it('refuses with 429 after too many wrong passwords for one email', async () => {
      users.findCredentials.mockResolvedValue(user('ACTIVE'));
      for (let i = 0; i < 5; i++) {
        await expect(service.login({ email: 'a@x.com', password: 'wrong' }, '9.9.9.9')).rejects.toThrow('Invalid email or password');
      }
      await expect(service.login({ email: 'a@x.com', password: 'Correct#123' }, '9.9.9.9')).rejects.toThrow('nhập sai quá nhiều lần');
      await expect(service.login({ email: 'b@x.com', password: 'Correct#123' }, '8.8.8.8')).resolves.toHaveProperty('accessToken');
    });

    it('issues tokens and stores only the refresh token hash', async () => {
      users.findCredentials.mockResolvedValue(user('ACTIVE'));
      const out = await service.login({ email: 'a@x.com', password: 'Correct#123' });
      expect(out.role).toBe('STUDENT');
      expect(users.touchLastLogin).toHaveBeenCalledWith('u1');
      const stored = tokens.insert.mock.calls[0][0] as { tokenHash: string };
      expect(stored.tokenHash).toBe(sha256(out.refreshToken));
      expect(stored.tokenHash).not.toBe(out.refreshToken);
    });
  });

  describe('verifyEmail', () => {
    it('looks the token up by hash, marks it used and verifies the user once', async () => {
      authTokens.findOne.mockResolvedValue({ id: 't9', userId: 'u1' } as AuthToken);
      await service.verifyEmail('raw-token');
      const where = (authTokens.findOne.mock.calls[0][0] as { where: { tokenHash: string; purpose: string } }).where;
      expect(where.tokenHash).toBe(sha256('raw-token'));
      expect(where.purpose).toBe('EMAIL_VERIFY');
      expect(repo(AuthToken).update).toHaveBeenCalledWith('t9', { usedAt: expect.any(Date) });
      expect(repo(User).update).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'u1' }), { emailVerifiedAt: expect.any(Date) },
      );
    });

    it('rejects an unknown, used or expired token with 400', async () => {
      authTokens.findOne.mockResolvedValue(null);
      await expect(service.verifyEmail('bad')).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('resendVerification', () => {
    it('does nothing (and says nothing) for an unknown or already verified email', async () => {
      users.findByEmail.mockResolvedValueOnce(null).mockResolvedValueOnce(user('ACTIVE'));
      await service.resendVerification('no@x.com');
      await service.resendVerification('a@x.com');
      expect(mail.send).not.toHaveBeenCalled();
    });

    it('voids earlier links and sends a new one', async () => {
      users.findByEmail.mockResolvedValue(user('ACTIVE', null));
      await service.resendVerification(' A@x.com ');
      expect(users.findByEmail).toHaveBeenCalledWith('a@x.com');
      expect(repo(AuthToken).update).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'u1', purpose: 'EMAIL_VERIFY' }), { usedAt: expect.any(Date) },
      );
      expect(repo(AuthToken).insert).toHaveBeenCalledTimes(1);
      expect(mail.send).toHaveBeenCalledTimes(1);
    });
  });

  describe('refresh', () => {
    const validRow = { id: 't1', userId: 'u1', expiresAt: new Date(Date.now() + 60_000) } as RefreshToken;

    it('rotates: revokes the old token and issues a new pair', async () => {
      tokens.findOne.mockResolvedValue(validRow);
      users.findState.mockResolvedValue(user('ACTIVE'));
      const out = await service.refresh('old-token');
      expect(tokens.update).toHaveBeenCalledWith('t1', { revokedAt: expect.any(Date) });
      expect(out.refreshToken).not.toBe('old-token');
    });

    it('rejects unknown or expired tokens', async () => {
      tokens.findOne.mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ ...validRow, expiresAt: new Date(Date.now() - 1) } as RefreshToken);
      await expect(service.refresh('x')).rejects.toBeInstanceOf(UnauthorizedException);
      await expect(service.refresh('x')).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rejects when the account is no longer active', async () => {
      tokens.findOne.mockResolvedValue(validRow);
      users.findState.mockResolvedValue(user('LOCKED'));
      await expect(service.refresh('x')).rejects.toThrow('Account not active');
      expect(tokens.update).not.toHaveBeenCalled();
    });

    it('a revoked token used again after the grace period revokes every session of the account (audit item 5)', async () => {
      tokens.findOne.mockResolvedValue({ ...validRow, revokedAt: new Date(Date.now() - REFRESH_REUSE_GRACE_MS - 1_000) } as RefreshToken);
      await expect(service.refresh('stolen')).rejects.toBeInstanceOf(UnauthorizedException);
      expect(tokens.update).toHaveBeenCalledWith({ userId: 'u1', revokedAt: expect.anything() }, { revokedAt: expect.any(Date) });
    });

    it('within the grace period (two tabs refreshing at once) it is only refused', async () => {
      tokens.findOne.mockResolvedValue({ ...validRow, revokedAt: new Date(Date.now() - 1_000) } as RefreshToken);
      await expect(service.refresh('same-cookie')).rejects.toBeInstanceOf(UnauthorizedException);
      expect(tokens.update).not.toHaveBeenCalled();
    });

    it('rejects a soft-deleted account even when its status is ACTIVE', async () => {
      tokens.findOne.mockResolvedValue(validRow);
      users.findState.mockResolvedValue({ ...user('ACTIVE'), deletedAt: new Date() } as User);
      await expect(service.refresh('x')).rejects.toThrow('Account not active');
    });
  });

  describe('login of a soft-deleted account', () => {
    it('answers like an unknown account (no enumeration of deleted accounts)', async () => {
      users.findCredentials.mockResolvedValue({ ...user('ACTIVE'), deletedAt: new Date() } as User);
      await expect(service.login({ email: 'a@x.com', password: 'secret123' })).rejects.toThrow('Invalid email or password');
    });
  });

  describe('password reset (ST-23)', () => {
    it('forgot-password on an unknown email sends nothing and does not throw', async () => {
      users.findCredentials.mockResolvedValue(null);
      await expect(service.requestPasswordReset('nobody@x.com')).resolves.toBeUndefined();
      expect(mail.send).not.toHaveBeenCalled();
    });

    it('a second link within the cooldown is not sent', async () => {
      (authTokens as unknown as { exist: jest.Mock }).exist = jest.fn().mockResolvedValue(true);
      await expect(service.sendPasswordReset('u1')).resolves.toBe(false);
      expect(mail.send).not.toHaveBeenCalled();
    });

    it('sends a one-time link and voids the previous unused ones', async () => {
      (authTokens as unknown as { exist: jest.Mock }).exist = jest.fn().mockResolvedValue(false);
      users.findById.mockResolvedValue(user('ACTIVE'));
      await expect(service.sendPasswordReset('u1')).resolves.toBe(true);
      expect(repo(AuthToken).update).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'u1', purpose: 'PASSWORD_RESET' }), { usedAt: expect.any(Date) });
      expect(repo(AuthToken).insert).toHaveBeenCalledWith(expect.objectContaining({ purpose: 'PASSWORD_RESET' }));
      const text = (mail.send.mock.calls[0][0] as { text: string }).text;
      expect(text).toContain('/reset-password?token=');
    });

    it('rejects an invalid or expired link', async () => {
      authTokens.findOne.mockResolvedValue(null);
      await expect(service.resetPassword('bad', 'newpass123')).rejects.toBeInstanceOf(BadRequestException);
    });

    it('sets the new hash, marks the link used and signs out every session', async () => {
      authTokens.findOne.mockResolvedValue({ id: 'r1', userId: 'u1' } as AuthToken);
      users.findState.mockResolvedValue(user('ACTIVE'));
      repo(AuthToken).update.mockResolvedValue({ affected: 1 });
      await service.resetPassword('good', 'newpass123');
      expect(repo(User).update).toHaveBeenCalledWith('u1', { passwordHash: expect.any(String) });
      expect(tokens.update).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u1' }), { revokedAt: expect.any(Date) });
    });

    it('a link used concurrently by another request is refused', async () => {
      authTokens.findOne.mockResolvedValue({ id: 'r1', userId: 'u1' } as AuthToken);
      users.findState.mockResolvedValue(user('ACTIVE'));
      repo(AuthToken).update.mockResolvedValue({ affected: 0 });
      await expect(service.resetPassword('good', 'newpass123')).rejects.toThrow('đã được sử dụng');
      expect(repo(User).update).not.toHaveBeenCalled();
    });
  });

  describe('OTP codes (migration 0044)', () => {
    const row = (code: string, extra: Partial<AuthToken> = {}) =>
      ({ id: 't1', userId: 'u1', purpose: 'EMAIL_VERIFY', codeHash: codeHash('u1', 'EMAIL_VERIFY', code), attempts: 0, ...extra } as AuthToken);

    it('e-mails a 6-digit code whose hash (bound to account and purpose) is stored, with a 15 min expiry', async () => {
            const before = Date.now();
      await service.register({ email: 'a@x.com', password: 'Correct#123', fullName: 'An', role: 'STUDENT' });
      const stored = repo(AuthToken).insert.mock.calls[0][0] as AuthToken;
      const { text, html } = mail.send.mock.calls[0][0] as { text: string; html: string };
      const code = /\b(\d{6})\b/.exec(text)![1];
      expect(html).toContain(code);
      expect(stored.codeHash).toBe(codeHash('new-user', 'EMAIL_VERIFY', code));
      expect(stored.codeExpiresAt!.getTime()).toBeLessThanOrEqual(before + 15 * 60_000 + 1000);
    });

    it('a right code verifies the email', async () => {
      users.findByEmail.mockResolvedValue(user('ACTIVE', null));
      authTokens.findOne.mockResolvedValue(row('123456'));
      repo(AuthToken).update.mockResolvedValue({ affected: 1 });
      await service.verifyEmailCode('A@x.com', '123456');
      expect(repo(User).update).toHaveBeenCalledWith(expect.objectContaining({ id: 'u1' }), expect.objectContaining({ emailVerifiedAt: expect.any(Date) }));
    });

    it('a wrong code counts a try and says how many are left; the last try voids the code', async () => {
      users.findByEmail.mockResolvedValue(user('ACTIVE', null));
      authTokens.findOne.mockResolvedValueOnce(row('123456'));
      await expect(service.verifyEmailCode('a@x.com', '000000')).rejects.toThrow(`còn ${MAX_CODE_ATTEMPTS - 1} lần`);
      expect(authTokens.update).toHaveBeenCalledWith('t1', { attempts: 1 });
      authTokens.findOne.mockResolvedValueOnce(row('123456', { attempts: MAX_CODE_ATTEMPTS - 1 }));
      await expect(service.verifyEmailCode('a@x.com', '000000')).rejects.toBeInstanceOf(BadRequestException);
      expect(authTokens.update).toHaveBeenLastCalledWith('t1', { attempts: MAX_CODE_ATTEMPTS, usedAt: expect.any(Date) });
    });

    it('unknown email, no code or an expired one: same error', async () => {
      users.findByEmail.mockResolvedValueOnce(null);
      await expect(service.verifyEmailCode('no@x.com', '123456')).rejects.toBeInstanceOf(BadRequestException);
      users.findByEmail.mockResolvedValueOnce(user('ACTIVE', null));
      authTokens.findOne.mockResolvedValueOnce(null);
      await expect(service.verifyEmailCode('a@x.com', '123456')).rejects.toBeInstanceOf(BadRequestException);
    });

    it('reset with a right code sets the password and signs the account out', async () => {
      users.findCredentials.mockResolvedValue(user('ACTIVE'));
      authTokens.findOne.mockResolvedValue(row('654321', { purpose: 'PASSWORD_RESET', codeHash: codeHash('u1', 'PASSWORD_RESET', '654321') }));
      repo(AuthToken).update.mockResolvedValue({ affected: 1 });
      await service.resetPasswordWithCode('a@x.com', '654321', 'NewPass#2026');
      const [, patch] = repo(User).update.mock.calls[0];
      expect(await bcrypt.compare('NewPass#2026', (patch as { passwordHash: string }).passwordHash)).toBe(true);
      expect(tokens.update).toHaveBeenCalled();
    });

    it('a mail that fails to send does not break registration (mailSent false)', async () => {
            mail.send.mockRejectedValueOnce(new Error('535 auth'));
      const out = await service.register({ email: 'a@x.com', password: 'Correct#123', fullName: 'An', role: 'STUDENT' });
      expect(out.mailSent).toBe(false);
    });
  });
});
