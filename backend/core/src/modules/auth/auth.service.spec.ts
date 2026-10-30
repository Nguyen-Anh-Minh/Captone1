import { ConflictException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { createHash } from 'crypto';
import { DataSource, Repository } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { RefreshToken } from './entities/refresh-token.entity';

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

describe('AuthService', () => {
  let users: jest.Mocked<Pick<UsersService, 'existsByEmail' | 'findCredentials' | 'findById' | 'touchLastLogin'>>;
  let tokens: jest.Mocked<Pick<Repository<RefreshToken>, 'findOne' | 'update' | 'insert'>>;
  let service: AuthService;
  let passwordHash: string;

  const user = (status: User['status']) => ({ id: 'u1', roleId: 1, status, passwordHash } as User);

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET = 'test-secret';
    passwordHash = await bcrypt.hash('Correct#123', 4);
  });

  beforeEach(() => {
    users = {
      existsByEmail: jest.fn(),
      findCredentials: jest.fn(),
      findById: jest.fn(),
      touchLastLogin: jest.fn(),
    };
    tokens = { findOne: jest.fn(), update: jest.fn(), insert: jest.fn() };
    service = new AuthService(
      {} as DataSource,
      new JwtService(),
      users as unknown as UsersService,
      tokens as unknown as Repository<RefreshToken>,
    );
  });

  describe('register', () => {
    it('rejects an email that is already registered', async () => {
      users.existsByEmail.mockResolvedValue(true);
      await expect(service.register({ email: 'A@x.com', password: 'Correct#123', fullName: 'A', role: 'STUDENT' }))
        .rejects.toBeInstanceOf(ConflictException);
      expect(users.existsByEmail).toHaveBeenCalledWith('a@x.com');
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
        .rejects.toBeInstanceOf(ForbiddenException);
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

  describe('refresh', () => {
    const validRow = { id: 't1', userId: 'u1', expiresAt: new Date(Date.now() + 60_000) } as RefreshToken;

    it('rotates: revokes the old token and issues a new pair', async () => {
      tokens.findOne.mockResolvedValue(validRow);
      users.findById.mockResolvedValue(user('ACTIVE'));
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
      users.findById.mockResolvedValue(user('LOCKED'));
      await expect(service.refresh('x')).rejects.toThrow('Account not active');
      expect(tokens.update).not.toHaveBeenCalled();
    });
  });
});
