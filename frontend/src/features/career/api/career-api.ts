import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';

/** GET /students/me/career/radar (CareerService.radar): demand of each skill in the open jobs of the scope. */
export interface RadarItem {
  skillId: number;
  name: string;
  sector: string | null;
  category: string | null;
  jobs: number;
  required: number;
  preferred: number;
  companies: number;
  /** % of the jobs in scope that ask for the skill. */
  share: number;
  owned: boolean;
  learning: 'NOT_STARTED' | 'IN_PROGRESS' | 'READY' | null;
  /** Prerequisite of another skill in the list (learn it first). */
  foundation: boolean;
}
export interface Radar {
  scope: { sectors: string[]; sectorSource: string | null; location: string | null; totalJobs: number; companies: number };
  summary: { owned: number; missing: number };
  items: RadarItem[];
  note: string;
}

/** GET /students/me/career/dna (CareerService.dna). */
export interface DnaGroup {
  nodeId: number;
  name: string;
  kind: 'SPECIALIZATION' | 'JOB_FAMILY' | 'JOB_ROLE';
  ownedSkills: { skillId: number; name: string }[];
  missingSkills: { skillId: number; name: string; jobs: number }[];
  openJobs: number;
}
export interface Dna {
  empty: boolean;
  primaryIndustry: string | null;
  industries: { name: string; ownedSkills: number; domains: { id: number; name: string; ownedSkills: number; groups: DnaGroup[] }[] }[];
  shared: { skillId: number; name: string; domains: number }[];
  unclassified: { skillId: number; name: string }[];
  totalSkills: number;
  note?: string;
}

/** POST /match/simulate: hypothetical result, never stored. */
export interface SimulationSide {
  overallScore: number | null;
  dataSufficiency: 'SUFFICIENT' | 'LIMITED' | 'INSUFFICIENT' | null;
  eligibilityStatus: string | null;
  eligibilityReasons: string[] | null;
  matchedSkills: string[];
  missingSkills: string[];
  /** Same groups as the job page: only a related skill / still to verify (not counted as missing). */
  partialSkills?: string[];
  unverifiedSkills?: string[];
}
export interface Simulation {
  status: string;
  hypothetical: true;
  message?: string;
  job?: { id: string; title: string; companyName: string };
  addedSkills?: string[];
  alreadyHad?: string[];
  newlyMatched?: string[];
  before?: SimulationSide;
  after?: SimulationSide;
  label?: string;
}

/**
 * missingSkills: no evidence at all. partialSkills: only a related skill in the CV (e.g. "SQL via PostgreSQL");
 * unverifiedSkills: required skills still to verify. The job page shows the same three groups.
 */
export interface TargetJob {
  job?: { id: string; title: string; companyName: string };
  score: number;
  missingSkills: string[];
  partialSkills?: string[];
  unverifiedSkills?: string[];
}
export interface CatalogSkill { id: number; canonicalName: string; sector: string | null }

export function useRadar(q: { sector?: string; location?: string }) {
  const p = new URLSearchParams();
  if (q.sector) p.set('sector', q.sector);
  if (q.location) p.set('location', q.location);
  return useQuery({
    queryKey: ['career', 'radar', q] as const,
    queryFn: () => apiClient<Radar>(`/students/me/career/radar?${p}`),
    placeholderData: keepPreviousData,
  });
}

export function useDna() {
  return useQuery({ queryKey: ['career', 'dna'] as const, queryFn: () => apiClient<Dna>('/students/me/career/dna') });
}

/** Jobs to simulate against: the student's current recommendations and same-domain jobs (GET /match/recommended). */
export function useTargetJobs() {
  return useQuery({
    queryKey: ['career', 'targets'] as const,
    queryFn: async () => {
      const r = await apiClient<{ cvVersionId: string | null; items: TargetJob[]; adjacent?: TargetJob[] }>('/match/recommended');
      return { cvVersionId: r.cvVersionId, jobs: [...r.items, ...(r.adjacent ?? [])].filter((j) => j.job) };
    },
    staleTime: 5 * 60_000,
  });
}

export function useSkillCatalog() {
  return useQuery({ queryKey: ['skills', 'catalog'] as const, queryFn: () => apiClient<CatalogSkill[]>('/skills'), staleTime: 10 * 60_000 });
}

export function useSimulate() {
  return useMutation({
    mutationFn: (body: { jobId: string; skillIds: number[] }) =>
      apiClient<Simulation>('/match/simulate', { method: 'POST', body: JSON.stringify(body) }),
  });
}

/** Saves "kỹ năng muốn học" with the existing roadmap progress endpoint (never changes a level). */
export function useMarkLearning() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ skillId, status }: { skillId: number; status: 'IN_PROGRESS' | 'NOT_STARTED' }) =>
      apiClient<unknown>(`/students/me/roadmap/skills/${skillId}/progress`, { method: 'PUT', body: JSON.stringify({ status }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['career'] }),
  });
}

export function useSkillJobs(skillId: number | null) {
  return useQuery({
    queryKey: ['career', 'skill-jobs', skillId] as const,
    queryFn: () => apiClient<{ id: string; title: string; companyName: string; location: string; requirement: string }[]>(`/students/me/roadmap/skills/${skillId}/jobs`),
    enabled: skillId !== null,
  });
}

/** GET /students/me/career/mobility (CareerService.mobility). */
export interface Direction {
  nodeId: number;
  name: string;
  kind: string;
  industry: string;
  domain: string | null;
  haveSkills: string[];
  transferableSkills: string[];
  toLearn: { skillId: number; name: string; jobs: number }[];
  totalSkills: number;
  openJobs: number;
  /** Open jobs of this direction that require a professional licence. */
  licensedJobs: number;
}
export interface Mobility { empty: boolean; primaryIndustry: string | null; direct: Direction[]; related: Direction[]; transfer: Direction[]; note?: string }

export function useMobility() {
  return useQuery({ queryKey: ['career', 'mobility'] as const, queryFn: () => apiClient<Mobility>('/students/me/career/mobility') });
}
