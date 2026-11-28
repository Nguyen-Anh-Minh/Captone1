import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Skill } from './entities/skill.entity';

@Injectable()
export class SkillsService {
  constructor(@InjectRepository(Skill) private readonly skills: Repository<Skill>) {}

  /** Skill catalog for pickers. */
  catalog(): Promise<Skill[]> {
    return this.skills.find({ where: { isActive: true }, order: { canonicalName: 'ASC' } });
  }

  /** An active skill with its name and category, or null. */
  findActive(id: number): Promise<Skill | null> {
    return this.skills.findOneBy({ id, isActive: true });
  }

  /** Several active skills (unknown or inactive ids are left out). */
  findActiveMany(ids: number[]): Promise<Skill[]> {
    if (!ids.length) return Promise.resolve([]);
    return this.skills.find({ where: { id: In(ids), isActive: true } });
  }

  isActive(id: number): Promise<boolean> {
    return this.skills.exist({ where: { id, isActive: true } });
  }
}
