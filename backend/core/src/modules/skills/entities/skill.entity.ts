import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('skills')
export class Skill {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'canonical_name' }) canonicalName: string;
  @Column({ type: 'varchar', nullable: true }) category: string | null;
  @Column({ name: 'is_active' }) isActive: boolean;
}
