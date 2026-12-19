import { ForbiddenException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { MailService } from '../../infrastructure/mail/mail.service';
import { StudentProfile } from '../profile/entities/student-profile.entity';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AccountStateService } from './account-state.service';
import { AuthService } from './auth.service';
import { AuthToken } from './entities/auth-token.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { checkGoogleClaims, GoogleTokenVerifier } from './google-token.verifier';

const CLIENT = 'abc.apps.googleusercontent.com';
const NOW = 1_700_000_000_000;
const good = { aud: CLIENT, iss: 'https://accounts.google.com', exp: String(NOW / 1000 + 600), sub: '42', email: 'Minh@Gmail.com', email_verified: 'true', name: 'Minh' };

describe('checkGoogleClaims', () => {
  it('accepts a token for our client and normalises the email', () => {
    expect(checkGoogleClaims(good, CLIENT, NOW)).toEqual({ sub: '42', email: 'minh@gmail.com', name: 'Minh' });
  });
  it.each([
    ['another client', { aud: 'other' }],
    ['a foreign issuer', { iss: 'evil.com' }],
    ['an expired token', { exp: String(NOW / 1000 - 1) }],
    ['an email Google did not verify', { email_verified: 'false' }],
  ])('refuses %s', (_label, patch) => {
    expect(() => checkGoogleClaims({ ...good, ...patch }, CLIENT, NOW)).toThrow(UnauthorizedException);
  });
});

describe('GoogleTokenVerifier', () => {
  it('is off without GOOGLE_CLIENT_ID', async () => {
    delete process.env.GOOGLE_CLIENT_ID;
    await expect(new GoogleTokenVerifier().verify('x')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});

describe('AuthService.loginWithGoogle', () => {
  let users: { findCredentials: jest.Mock; touchLastLogin: jest.Mock };
  let userRepo: { create: jest.Mock; save: jest.Mock; update: jest.Mock };
  let profileRepo: { insert: jest.Mock };
  let tokens: { insert: jest.Mock };
  let google: { verify: jest.Mock };
  let service: AuthService;

  beforeAll(() => { process.env.JWT_ACCESS_SECRET = 'test-secret'; });
  beforeEach(() => {
    users = { findCredentials: jest.fn(), touchLastLogin: jest.fn() };
    userRepo = { create: jest.fn((v) => v), save: jest.fn(async (v) => ({ id: 'new', ...v })), update: jest.fn() };
    profileRepo = { insert: jest.fn() };
    tokens = { insert: jest.fn() };
    google = { verify: jest.fn().mockResolvedValue({ sub: '42', email: 'minh@gmail.com', name: 'Minh' }) };
    const em = { getRepository: (e: unknown) => (e === User ? userRepo : e === StudentProfile ? profileRepo : null) } as unknown as EntityManager;
    const ds = { transaction: (fn: (m: EntityManager) => unknown) => fn(em) } as unknown as DataSource;
    service = new AuthService(
      ds, new JwtService(), users as unknown as UsersService, {} as MailService,
      tokens as unknown as Repository<RefreshToken>, {} as Repository<AuthToken>, { invalidate: jest.fn() } as unknown as AccountStateService,
      undefined, undefined, google as unknown as GoogleTokenVerifier,
    );
  });

  it('creates a verified STUDENT with a profile for a new address, without a password', async () => {
    users.findCredentials.mockResolvedValue(null);
    const out = await service.loginWithGoogle('id-token');
    expect(userRepo.save).toHaveBeenCalledWith(expect.objectContaining({ email: 'minh@gmail.com', passwordHash: null, status: 'ACTIVE', fullName: 'Minh' }));
    expect(userRepo.save.mock.calls[0][0].emailVerifiedAt).toBeInstanceOf(Date);
    expect(profileRepo.insert).toHaveBeenCalledWith({ userId: 'new' });
    expect(out).toHaveProperty('accessToken');
  });

  it('signs in an existing account and marks its email verified', async () => {
    users.findCredentials.mockResolvedValue({ id: 'u1', roleId: 2, status: 'ACTIVE', emailVerifiedAt: null, deletedAt: null });
    await service.loginWithGoogle('id-token');
    expect(userRepo.save).not.toHaveBeenCalled();
    expect(userRepo.update).toHaveBeenCalled();
    expect(users.touchLastLogin).toHaveBeenCalledWith('u1');
  });

  it('refuses a locked account', async () => {
    users.findCredentials.mockResolvedValue({ id: 'u1', roleId: 1, status: 'LOCKED', emailVerifiedAt: new Date(), deletedAt: null });
    await expect(service.loginWithGoogle('id-token')).rejects.toBeInstanceOf(ForbiddenException);
  });
});
