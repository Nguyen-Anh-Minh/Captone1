import { ConflictException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { DataSource, IsNull, Repository } from 'typeorm';
import { Company } from '../companies/entities/company.entity';
import { StudentProfile } from '../profile/entities/student-profile.entity';
import { ROLE_IDS, RoleCode, roleFromId, User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { RefreshToken } from './entities/refresh-token.entity';

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

@Injectable()
export class AuthService {
  constructor(
    private readonly ds: DataSource,
    private readonly jwt: JwtService,
    private readonly users: UsersService,
    @InjectRepository(RefreshToken) private readonly tokens: Repository<RefreshToken>,
  ) {}

  /** ST-01 / HR-01. Business accounts start PENDING until an Admin approves (AD-03). */
  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();
    if (await this.users.existsByEmail(email)) throw new ConflictException('Email already registered');
    const role = dto.role as RoleCode;
    return this.ds.transaction(async (em) => {
      const user = await em.getRepository(User).save(em.getRepository(User).create({
        email,
        passwordHash: await bcrypt.hash(dto.password, 10),
        roleId: ROLE_IDS[role],
        fullName: dto.fullName.trim(),
        status: role === RoleCode.BUSINESS ? 'PENDING' : 'ACTIVE',
      }));
      if (role === RoleCode.STUDENT) await em.getRepository(StudentProfile).insert({ userId: user.id });
      if (role === RoleCode.BUSINESS) {
        await em.getRepository(Company).insert({ ownerUserId: user.id, name: user.fullName, verificationStatus: 'PENDING' });
      }
      return { id: user.id, status: user.status };
    });
  }

  async login(dto: LoginDto) {
    const user = await this.users.findCredentials(dto.email.trim().toLowerCase());
    // Same message for unknown email and wrong password (no account enumeration).
    if (!user?.passwordHash || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (user.status === 'LOCKED') throw new ForbiddenException('Account is locked');
    if (user.status === 'PENDING') throw new ForbiddenException('Account is waiting for approval');
    await this.users.touchLastLogin(user.id);
    return this.issueTokens(user.id, roleFromId(user.roleId));
  }

  /** Refresh-token rotation: the old token is revoked, a new pair is issued. */
  async refresh(refreshToken: string) {
    const row = await this.tokens.findOne({ where: { tokenHash: sha256(refreshToken), revokedAt: IsNull() } });
    if (!row || row.expiresAt < new Date()) throw new UnauthorizedException('Refresh token invalid');
    const user = await this.users.findById(row.userId);
    if (!user || user.status !== 'ACTIVE') throw new UnauthorizedException('Account not active');
    await this.tokens.update(row.id, { revokedAt: new Date() });
    return this.issueTokens(user.id, roleFromId(user.roleId));
  }

  async logout(refreshToken: string) {
    await this.tokens.update({ tokenHash: sha256(refreshToken) }, { revokedAt: new Date() });
  }

  /** Called when an Admin locks an account (AD-03): existing sessions stop working at refresh. */
  async revokeAll(userId: string) {
    await this.tokens.update({ userId, revokedAt: IsNull() }, { revokedAt: new Date() });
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
