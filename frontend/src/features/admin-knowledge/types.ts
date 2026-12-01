/** Shapes of /admin/knowledge (Core module knowledge, migration 0031). Contract: docs/FEATURE_MAP.md. */
export type NodeKind = 'DOMAIN' | 'SPECIALIZATION' | 'JOB_FAMILY' | 'JOB_ROLE';
export type RelationType = 'IMPLIES' | 'SIMILAR' | 'PREREQUISITE';
export type KnowledgeSource = 'SEED' | 'CURATED_AI' | 'ADMIN';

export const NODE_KIND_LABEL: Record<NodeKind, string> = {
  DOMAIN: 'Lĩnh vực chuyên môn', SPECIALIZATION: 'Chuyên ngành', JOB_FAMILY: 'Nhóm nghề', JOB_ROLE: 'Vị trí công việc',
};
export const RELATION_LABEL: Record<RelationType, string> = {
  IMPLIES: 'Liên quan (bằng chứng một phần)', SIMILAR: 'Có thể chuyển đổi', PREREQUISITE: 'Kỹ năng nền tảng (chỉ dùng cho lộ trình)',
};
export const SOURCE_LABEL: Record<KnowledgeSource, string> = { SEED: 'Có sẵn', CURATED_AI: 'AI soạn, chờ rà soát', ADMIN: 'Admin' };
export const SKILL_CATEGORIES = ['Domain', 'Tool', 'Framework', 'Language', 'Soft skill', 'Cloud'] as const;

export interface IndustryOverview {
  id: number; name: string; nameEn: string | null; requiresContentReview: boolean; isActive: boolean; displayOrder: number;
  skills: number; aliases: number; relations: number; nodes: number; openJobs: number; activeBanks: number; banksAwaitingReview: number;
}
export interface KnowledgeOverview {
  industries: IndustryOverview[];
  unclassifiedFields: { field: string; jobs: number }[];
  pendingReview: { skills: number; aliases: number; relations: number; nodes: number; unclassifiedSkills: number };
  pendingProposals: number;
}
export interface TreeNode {
  id: number; parentId: number | null; kind: NodeKind; name: string; nameEn: string | null; aliases: string[];
  description: string | null; isActive: boolean; source: KnowledgeSource; reviewedAt: string | null; skillCount: number; children: TreeNode[];
}
export interface KSkill {
  id: number; name: string; category: string | null; industry: string | null; isActive: boolean; source: KnowledgeSource;
  reviewedAt: string | null; relationCount: number; jobCount: number;
  aliases: { id: number; alias: string; source: string; reviewedAt: string | null }[];
  nodes: { id: number; kind: NodeKind; name: string; industry: string }[];
}
export interface KRelation {
  id: number; relation: RelationType; weight: number; source: KnowledgeSource; reviewedAt: string | null;
  fromId: number; fromName: string; fromIndustry: string | null; toId: number; toName: string; toIndustry: string | null; crossIndustry: boolean;
}
export interface KProposal {
  id: number; kind: 'SKILL' | 'ALIAS' | 'RELATION'; term: string; occurrences: number; origin: string; status: string;
  evidence: string | null; createdAt: string; suggestedSkillId: number | null; suggestedSkill: string | null; suggestedIndustry: string | null;
}
export interface DuplicatePair { a: { id: number; name: string }; b: { id: number; name: string }; reason: 'SAME_KEY' | 'SIMILAR_NAME'; similarity: number; via: string }
export interface AuditEntry { id: number; entity: string; entityId: string; action: string; beforeData: unknown; afterData: unknown; createdAt: string; actor: string | null }
export interface ImportReport { dryRun: boolean; createdSkills: number; addedAliases: number; linkedNodes: number; createdRelations: number; conflicts: string[]; unknownNodes: string[] }
