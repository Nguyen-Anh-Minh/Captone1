import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ROLE_IDS, RoleCode, User } from './entities/user.entity';

export interface UserSearch { q?: string; role?: RoleCode; status?: string; page: number; }

const PAGE_SIZE = 20;

export type UserSummary = Pick<User, 'id' | 'email' | 'fullName' | 'roleId' | 'status' | 'emailVerifiedAt'>;

/** Read access to accounts shared by auth and admin. Writes stay in the use case that owns them. */
@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private readonly users: Repository<User>) {}

  existsByEmail(email: string): Promise<boolean> {
    return this.users.exist({ where: { email } });
  }

  /** Includes the password hash, which is excluded from every other read. */
  findCredentials(email: string): Promise<User | null> {
    return this.users.findOne({ where: { email }, select: ['id', 'email', 'fullName', 'roleId', 'status', 'emailVerifiedAt', 'passwordHash', 'deletedAt'] });
  }

  /** Status, role and soft-delete marker (refresh and password reset refuse a deleted account). */
  findState(id: string): Promise<Pick<User, 'id' | 'roleId' | 'status' | 'deletedAt'> | null> {
    return this.users.findOne({ where: { id }, select: ['id', 'roleId', 'status', 'deletedAt'] });
  }

  findById(id: string): Promise<User | null> {
    return this.users.findOneBy({ id });
  }

  findByEmail(email: string): Promise<User | null> {
    return this.users.findOneBy({ email });
  }

  findSummary(id: string): Promise<UserSummary | null> {
    return this.users.findOne({ where: { id }, select: ['id', 'email', 'fullName', 'roleId', 'status', 'emailVerifiedAt'] });
  }

  /** The signed-in user's own summary plus their phone (GET /auth/me only; never in bulk lookups). */
  findMe(id: string): Promise<(UserSummary & Pick<User, 'phone'>) | null> {
    return this.users.findOne({ where: { id }, select: ['id', 'email', 'fullName', 'roleId', 'status', 'emailVerifiedAt', 'phone'] });
  }

  /** Several summaries in one query (talent search reveals identities in bulk). */
  findSummaries(ids: string[]): Promise<UserSummary[]> {
    if (!ids.length) return Promise.resolve([]);
    return this.users.find({ where: { id: In(ids) }, select: ['id', 'email', 'fullName', 'roleId', 'status', 'emailVerifiedAt'] });
  }

  /** AD-02: newest first, 20 per page. */
  async search(q: UserSearch): Promise<{ items: User[]; total: number }> {
    const qb = this.users.createQueryBuilder('u');
    if (q.q) qb.andWhere('(u.email LIKE :q OR u.full_name LIKE :q)', { q: `%${q.q}%` });
    if (q.role) qb.andWhere('u.role_id = :r', { r: ROLE_IDS[q.role] });
    if (q.status) qb.andWhere('u.status = :s', { s: q.status });
    const [items, total] = await qb.orderBy('u.createdAt', 'DESC').skip((q.page - 1) * PAGE_SIZE).take(PAGE_SIZE).getManyAndCount();
    return { items, total };
  }

  async touchLastLogin(id: string): Promise<void> {
    await this.users.update(id, { lastLoginAt: new Date() });
  }
}
