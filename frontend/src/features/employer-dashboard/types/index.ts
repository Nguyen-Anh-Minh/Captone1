import type { ApplicationStatus } from '@/features/applicants/types';

/** GET /companies/me/dashboard?days= (Core applications/employer-dashboard.service). */
export type DashboardPeriod = 7 | 30 | 90;

export interface EmployerDashboard {
  company: { id: string; name: string; logoUrl: string | null; industry: string | null; verificationStatus: string };
  period: { days: DashboardPeriod; since: string };
  /** Advisory AI score from which an application counts as "phù hợp" (display only). */
  goodFitScore: number;
  kpis: {
    openJobs: number; pendingJobs: number; totalJobs: number; totalApplications: number; newApplications: number;
    goodFitApplications: number; upcomingInterviews: number; hired: number; awaitingReview: number;
  };
  byStatus: Partial<Record<ApplicationStatus, number>>;
  funnel: { applied: number; reviewed: number; interviewed: number; hired: number; rejected: number };
  timeline: { day: string; count: number }[];
  upcomingInterviews: {
    id: string; scheduledAt: string; durationMin: number; mode: 'ONLINE' | 'ONSITE'; status: string;
    applicationId: string; candidateName: string | null; jobId: string; jobTitle: string;
  }[];
  recentJobs: {
    id: string; title: string; field: string; status: string; publishedAt: string | null; expiresAt: string | null; createdAt: string;
    applicationCount: number; newApplicationCount: number; goodFitCount: number;
  }[];
  topCandidates: {
    id: string; status: ApplicationStatus; matchScore: number; appliedAt: string; fullName: string | null; jobId: string; jobTitle: string;
  }[];
  activity: {
    kind: 'APPLIED' | 'STATUS'; applicationId: string; toStatus: ApplicationStatus | null; at: string;
    candidateName: string | null; jobTitle: string;
  }[];
}
