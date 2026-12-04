import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CompanyQuery } from './dto/company-query.dto';
import { CompanyDto } from './dto/company.dto';
import { Company } from './entities/company.entity';

export interface CompanyListItem extends Company { ownerEmail: string; ownerName: string; ownerStatus: string; }

@Injectable()
export class CompaniesService {
  constructor(@InjectRepository(Company) private readonly companies: Repository<Company>) {}

  /**
   * The company of an HR account: the one it registered (OWNER) or was invited to (MEMBER), via company_members
   * (migration 0038). Every HR feature goes through here, so all members of a company see and manage its jobs.
   */
  async findMine(userId: string): Promise<Company> {
    return (await this.membership(userId)).company;
  }

  /** The account's company and its role in it; 404 when the account belongs to none (e.g. removed by the owner). */
  async membership(userId: string): Promise<{ company: Company; role: 'OWNER' | 'MEMBER' }> {
    const row = await this.companies.createQueryBuilder('c')
      .innerJoin('company_members', 'm', 'm.company_id = c.id')
      .addSelect('m.role', 'memberRole')
      .where('m.user_id = :userId', { userId })
      .getRawAndEntities();
    const company = row.entities[0];
    if (!company) throw new NotFoundException('Company not found');
    return { company, role: row.raw[0].memberRole === 'OWNER' ? 'OWNER' : 'MEMBER' };
  }

  /** Active HR accounts of a company (notifications to "the company" go to all of them). */
  async memberIds(companyId: string): Promise<string[]> {
    const rows: { id: string }[] = await this.companies.manager.query(
      `SELECT u.id FROM company_members m JOIN users u ON u.id = m.user_id
        WHERE m.company_id = ? AND u.status = 'ACTIVE' AND u.deleted_at IS NULL`, [companyId]);
    return rows.map((r) => r.id);
  }

  /** Only the owner edits the company profile (members manage jobs and applicants). */
  async updateMine(userId: string, dto: CompanyDto): Promise<Company> {
    const { company, role } = await this.membership(userId);
    if (role !== 'OWNER') throw new ForbiddenException('Chỉ tài khoản chủ doanh nghiệp được sửa hồ sơ công ty.');
    // Saving the profile answers an Admin's "request more information" (MASTER PROMPT §22.5).
    await this.companies.update(company.id, { ...dto, infoRequestedAt: null, infoRequestNote: null });
    return this.findMine(userId);
  }

  findById(id: string): Promise<Company | null> {
    return this.companies.findOneBy({ id });
  }

  /** AD-03.1: oldest pending first when filtering PENDING, newest first otherwise; with the owner account. */
  async search(q: CompanyQuery): Promise<{ items: CompanyListItem[]; total: number; page: number; size: number }> {
    const qb = this.companies.createQueryBuilder('c')
      .innerJoin('users', 'u', 'u.id = c.owner_user_id') // read-only projection of the owner account
      .addSelect(['u.email AS `ownerEmail`', 'u.full_name AS `ownerName`', 'u.status AS `ownerStatus`']);
    if (q.status) qb.andWhere('c.verification_status = :s', { s: q.status });
    if (q.q) qb.andWhere('(c.name LIKE :q OR u.email LIKE :q)', { q: `%${q.q}%` });
    const total = await qb.getCount();
    const { entities, raw } = await qb.orderBy('c.created_at', q.status === 'PENDING' ? 'ASC' : 'DESC')
      .offset((q.page - 1) * q.size).limit(q.size).getRawAndEntities();
    const items = entities.map((c, i) => ({
      ...c, ownerEmail: raw[i].ownerEmail, ownerName: raw[i].ownerName, ownerStatus: raw[i].ownerStatus,
    }));
    return { items, total, page: q.page, size: q.size };
  }
}
