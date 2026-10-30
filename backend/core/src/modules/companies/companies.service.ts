import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CompanyDto } from './dto/company.dto';
import { Company } from './entities/company.entity';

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
    await this.companies.update(company.id, dto);
    return this.findMine(userId);
  }
}
