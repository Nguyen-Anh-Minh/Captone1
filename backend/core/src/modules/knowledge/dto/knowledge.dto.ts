import { Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength, ValidateNested,
} from 'class-validator';
import { KNOWLEDGE_SOURCES, NODE_KINDS, RELATION_TYPES, SKILL_CATEGORIES } from '../domain/knowledge-rules';

export class IndustryDto {
  @IsString() @MinLength(2) @MaxLength(64) name!: string;
  @IsOptional() @IsString() @MaxLength(100) nameEn?: string;
  @IsOptional() @IsBoolean() requiresContentReview?: boolean;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsInt() @Min(0) @Max(999) displayOrder?: number;
}
export class UpdateIndustryDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(64) name?: string;
  @IsOptional() @IsString() @MaxLength(100) nameEn?: string;
  @IsOptional() @IsBoolean() requiresContentReview?: boolean;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsInt() @Min(0) @Max(999) displayOrder?: number;
}

export class NodeDto {
  @IsInt() industryId!: number;
  @IsOptional() @IsInt() parentId?: number | null;
  @IsIn(NODE_KINDS) kind!: (typeof NODE_KINDS)[number];
  @IsString() @MinLength(2) @MaxLength(150) name!: string;
  @IsOptional() @IsString() @MaxLength(150) nameEn?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) @MaxLength(120, { each: true }) aliases?: string[];
  @IsOptional() @IsString() @MaxLength(500) description?: string;
}
export class UpdateNodeDto {
  @IsOptional() @IsInt() parentId?: number | null;
  @IsOptional() @IsIn(NODE_KINDS) kind?: (typeof NODE_KINDS)[number];
  @IsOptional() @IsString() @MinLength(2) @MaxLength(150) name?: string;
  @IsOptional() @IsString() @MaxLength(150) nameEn?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) @MaxLength(120, { each: true }) aliases?: string[];
  @IsOptional() @IsString() @MaxLength(500) description?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
export class NodeSkillsDto {
  @IsArray() @ArrayMaxSize(300) @IsInt({ each: true }) skillIds!: number[];
}

export class SkillQuery {
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  /** Industry name; `none` = skills of every industry (sector NULL). */
  @IsOptional() @IsString() @MaxLength(100) industry?: string;
  @IsOptional() @IsIn(KNOWLEDGE_SOURCES) source?: string;
  @IsOptional() @IsIn(['unreviewed', 'unclassified', 'inactive']) filter?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(200) size?: number;
}
export class SkillDto {
  @IsString() @MinLength(1) @MaxLength(120) name!: string;
  @IsOptional() @IsIn(SKILL_CATEGORIES) category?: string;
  /** null = useful in every industry. */
  @IsOptional() @IsString() @MaxLength(100) industry?: string | null;
  @IsOptional() @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) @MaxLength(120, { each: true }) aliases?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(30) @IsInt({ each: true }) nodeIds?: number[];
}
export class UpdateSkillDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(120) name?: string;
  @IsOptional() @IsIn(SKILL_CATEGORIES) category?: string;
  @IsOptional() @IsString() @MaxLength(100) industry?: string | null;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsArray() @ArrayMaxSize(30) @IsInt({ each: true }) nodeIds?: number[];
}
export class AliasDto {
  @IsString() @MinLength(1) @MaxLength(120) alias!: string;
}

export class RelationQuery {
  @IsOptional() @Type(() => Number) @IsInt() skillId?: number;
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @IsIn(['unreviewed', 'cross-industry']) filter?: string;
}
export class RelationDto {
  @IsInt() skillId!: number;
  @IsInt() relatedSkillId!: number;
  @IsIn(RELATION_TYPES) relation!: (typeof RELATION_TYPES)[number];
  @IsNumber() @Min(0.05) @Max(1) weight!: number;
}
export class UpdateRelationDto {
  @IsNumber() @Min(0.05) @Max(1) weight!: number;
}

export class ReviewDto {
  @IsIn(['skill', 'alias', 'relation', 'node']) entity!: 'skill' | 'alias' | 'relation' | 'node';
  @IsArray() @ArrayMaxSize(500) @IsInt({ each: true }) ids!: number[];
}

export class FieldIndustryDto {
  @IsString() @MinLength(1) @MaxLength(120) field!: string;
  @IsString() @MaxLength(100) industry!: string;
}

export class ProposalDecisionDto {
  @IsIn(['APPROVE_ALIAS', 'APPROVE_SKILL', 'REJECT']) decision!: 'APPROVE_ALIAS' | 'APPROVE_SKILL' | 'REJECT';
  /** APPROVE_ALIAS: the skill the term is another name of. */
  @IsOptional() @IsInt() skillId?: number;
  /** APPROVE_SKILL: industry (null = every industry), category, optional relation to an existing skill. */
  @IsOptional() @IsString() @MaxLength(100) industry?: string | null;
  @IsOptional() @IsIn(SKILL_CATEGORIES) category?: string;
  @IsOptional() @IsInt() relatedSkillId?: number;
  @IsOptional() @IsIn(RELATION_TYPES) relation?: (typeof RELATION_TYPES)[number];
  @IsOptional() @IsNumber() @Min(0.05) @Max(1) weight?: number;
}

class ImportSkill {
  @IsString() @MinLength(1) @MaxLength(120) name!: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsString() industry?: string | null;
  @IsOptional() @IsArray() @IsString({ each: true }) aliases?: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) nodes?: string[];
}
class ImportRelation {
  @IsString() from!: string;
  @IsString() to!: string;
  @IsIn(RELATION_TYPES) relation!: (typeof RELATION_TYPES)[number];
  @IsNumber() @Min(0.05) @Max(1) weight!: number;
}
export class ImportDto {
  @IsIn(['json', 'csv']) format!: 'json' | 'csv';
  /** true = report what would change, write nothing. */
  @IsOptional() @IsBoolean() dryRun?: boolean;
  /** csv: columns name,category,industry,aliases (a|b),nodes (node names a|b). */
  @IsOptional() @IsString() @MaxLength(2_000_000) csv?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(5000) @ValidateNested({ each: true }) @Type(() => ImportSkill) skills?: ImportSkill[];
  @IsOptional() @IsArray() @ArrayMaxSize(5000) @ValidateNested({ each: true }) @Type(() => ImportRelation) relations?: ImportRelation[];
}

export class AuditQuery {
  @IsOptional() @IsString() @MaxLength(30) entity?: string;
  @IsOptional() @IsString() @MaxLength(64) entityId?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
}
