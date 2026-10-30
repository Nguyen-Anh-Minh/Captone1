import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Skill } from './entities/skill.entity';

@Injectable()
export class SkillsService {
  constructor(@InjectRepository(Skill) private readonly skills: Repository<Skill>) {}

  /** Skill catalog for pickers. */
  catalog(): Promise<Skill[]> {
    return this.skills.find({ where: { isActive: true }, order: { canonicalName: 'ASC' } });
  }

  isActive(id: number): Promise<boolean> {
    return this.skills.exist({ where: { id, isActive: true } });
  }
}
