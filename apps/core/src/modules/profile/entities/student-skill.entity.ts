import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { Skill } from '../../skills/entities/skill.entity';

@Entity('student_skills')
export class StudentSkill {
  @PrimaryColumn({ name: 'student_id', type: 'uuid' }) studentId: string;
  @PrimaryColumn({ name: 'skill_id', type: 'int' }) skillId: number;
  @ManyToOne(() => Skill) @JoinColumn({ name: 'skill_id' }) skill: Skill;
  @Column({ type: 'smallint' }) proficiency: number;
  @Column({ type: 'decimal', precision: 3, scale: 1, nullable: true }) years: string | null;
}
