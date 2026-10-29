import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';

export type UserSummary = Pick<User, 'id' | 'email' | 'fullName' | 'roleId' | 'status'>;

/** Read access to accounts shared by auth and admin. Writes stay in the use case that owns them. */
@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private readonly users: Repository<User>) {}

  existsByEmail(email: string): Promise<boolean> {
    return this.users.exist({ where: { email } });
  }

  /** Includes the password hash, which is excluded from every other read. */
  findCredentials(email: string): Promise<User | null> {
    return this.users.findOne({ where: { email }, select: ['id', 'roleId', 'status', 'passwordHash'] });
  }

  findById(id: string): Promise<User | null> {
    return this.users.findOneBy({ id });
  }

  findSummary(id: string): Promise<UserSummary | null> {
    return this.users.findOne({ where: { id }, select: ['id', 'email', 'fullName', 'roleId', 'status'] });
  }

  async touchLastLogin(id: string): Promise<void> {
    await this.users.update(id, { lastLoginAt: new Date() });
  }
}
