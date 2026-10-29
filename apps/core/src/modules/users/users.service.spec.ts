import { Repository } from 'typeorm';
import { RoleCode, User } from './entities/user.entity';
import { UsersService } from './users.service';

describe('UsersService.search', () => {
  let qb: Record<'andWhere' | 'orderBy' | 'skip' | 'take' | 'getManyAndCount', jest.Mock>;
  let service: UsersService;

  beforeEach(() => {
    qb = {
      andWhere: jest.fn().mockReturnThis(), orderBy: jest.fn().mockReturnThis(), skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(), getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
    };
    service = new UsersService({ createQueryBuilder: () => qb } as unknown as Repository<User>);
  });

  it('combines keyword, role and status filters and pages by 20', async () => {
    await service.search({ q: 'an', role: RoleCode.BUSINESS, status: 'PENDING', page: 3 });
    expect(qb.andWhere).toHaveBeenCalledWith('(u.email LIKE :q OR u.full_name LIKE :q)', { q: '%an%' });
    expect(qb.andWhere).toHaveBeenCalledWith('u.role_id = :r', { r: 2 });
    expect(qb.andWhere).toHaveBeenCalledWith('u.status = :s', { s: 'PENDING' });
    expect(qb.skip).toHaveBeenCalledWith(40);
    expect(qb.take).toHaveBeenCalledWith(20);
  });

  it('adds no filter when none is given', async () => {
    await service.search({ page: 1 });
    expect(qb.andWhere).not.toHaveBeenCalled();
  });
});
