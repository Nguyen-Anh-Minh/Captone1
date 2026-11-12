import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { Skill } from '../../skills/entities/skill.entity';

@Entity('student_skills')
export class StudentSkill {
  @PrimaryColumn({ name: 'student_id', type: 'uuid' }) studentId: string;
  @PrimaryColumn({ name: 'skill_id', type: 'int' }) skillId: number;
  @ManyToOne(() => Skill) @JoinColumn({ name: 'skill_id' }) skill: Skill;
  @Column({ name: 'source_cv_version_id', type: 'char', length: 36, nullable: true }) sourceCvVersionId: string | null;
  @Column({ type: 'smallint', nullable: true }) proficiency: number | null;
  /** Who declared `proficiency`: the student (SELF_REPORTED) or unknown/seed (LEGACY). Never an assessment. */
  @Column({ name: 'proficiency_source', type: 'varchar', nullable: true }) proficiencySource: 'LEGACY' | 'SELF_REPORTED' | null;
  @Column({ type: 'decimal', precision: 3, scale: 1, nullable: true }) years: string | null;
}
