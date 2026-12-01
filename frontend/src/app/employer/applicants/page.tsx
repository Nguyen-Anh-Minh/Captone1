import { AtsBoard } from '@/features/applicants/components/ats-board';

export const metadata = { title: 'Quản lý ứng viên (ATS) | Smart Career' };

const STAGES = ['SUBMITTED', 'UNDER_REVIEW', 'INTERVIEW', 'ACCEPTED', 'REJECTED'] as const;
type Stage = (typeof STAGES)[number];

/** ATS (MASTER PROMPT HR §7.5): Kanban + table over GET /companies/me/applications; stages = Core status machine. */
export default function Page({ searchParams }: { searchParams: { jobId?: string; status?: string } }) {
  const status = STAGES.includes(searchParams.status as Stage) ? (searchParams.status as Stage) : undefined;
  return <AtsBoard initialJobId={searchParams.jobId} initialStatus={status} />;
}
