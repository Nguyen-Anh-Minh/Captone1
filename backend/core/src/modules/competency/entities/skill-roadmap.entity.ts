import {
  Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn,
} from 'typeorm';
import { Skill } from '../../skills/entities/skill.entity';

// SkillRoadmap and SkillRoadmapItem reference each other, so they share one file to avoid a circular import.

/** `target_key` value of the roadmap built from every open job (job_id NULL). */
export const ALL_JOBS_KEY = 'ALL';

@Entity('skill_roadmaps')
export class SkillRoadmap {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'student_id', type: 'uuid' }) studentId: string;
  @Column({ name: 'job_id', type: 'uuid', nullable: true }) jobId: string | null;
  @Column({ name: 'target_key' }) targetKey: string;
  @Column() title: string;
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 3 }) updatedAt: Date;
  @OneToMany(() => SkillRoadmapItem, (i) => i.roadmap) items: SkillRoadmapItem[];
}

export type RoadmapItemStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
export const ROADMAP_ITEM_STATUSES: RoadmapItemStatus[] = ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'];

@Entity('skill_roadmap_items')
export class SkillRoadmapItem {
  /** BIGINT AUTO_INCREMENT; mysql2 returns it as a string. */
  @PrimaryGeneratedColumn({ type: 'bigint' }) id: string;
  @Column({ name: 'roadmap_id', type: 'uuid' }) roadmapId: string;
  @ManyToOne(() => SkillRoadmap, (r) => r.items, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'roadmap_id' }) roadmap: SkillRoadmap;
  @Column({ name: 'skill_id', type: 'int' }) skillId: number;
  @ManyToOne(() => Skill) @JoinColumn({ name: 'skill_id' }) skill: Skill;
  @Column({ type: 'smallint' }) priority: number;
  @Column({ name: 'display_order', type: 'int' }) displayOrder: number;
  @Column({ name: 'current_level', type: 'smallint', nullable: true }) currentLevel: number | null;
  @Column({ name: 'target_level', type: 'smallint' }) targetLevel: number;
  @Column({ name: 'demand_count', type: 'int' }) demandCount: number;
  /** DECIMAL from MySQL, serialised as text. */
  @Column({ name: 'estimated_hours', type: 'decimal', precision: 8, scale: 2, nullable: true }) estimatedHours: string | null;
  @Column({ name: 'learning_guidance', type: 'text', nullable: true }) learningGuidance: string | null;
  @Column({ type: 'varchar' }) status: RoadmapItemStatus;
  @Column({ name: 'completed_at', type: 'datetime', precision: 3, nullable: true }) completedAt: Date | null;
}
