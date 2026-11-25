import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('skills')
export class Skill {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'canonical_name' }) canonicalName: string;
  @Column({ type: 'varchar', nullable: true }) category: string | null;
  @Column({ name: 'is_active' }) isActive: boolean;
  /** ADR-0008: sector group of the skill; null = useful in every sector (soft skills, office tools). */
  @Column({ type: 'varchar', length: 64, nullable: true }) sector: string | null;
}
