import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CompanyQuery } from './dto/company-query.dto';
import { CompanyDto } from './dto/company.dto';
import { Company } from './entities/company.entity';

export interface CompanyListItem extends Company { ownerEmail: string; ownerName: string; ownerStatus: string; }

@Injectable()
export class CompaniesService {
  constructor(@InjectRepository(Company) private readonly companies: Repository<Company>) {}

  /** The company owned by an employer account (created at registration). */
  async findMine(userId: string): Promise<Company> {
    const company = await this.companies.findOneBy({ ownerUserId: userId });
    if (!company) throw new NotFoundException('Company not found');
    return company;
  }

  async updateMine(userId: string, dto: CompanyDto): Promise<Company> {
    const company = await this.findMine(userId);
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
