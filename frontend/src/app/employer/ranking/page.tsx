import { ApplicantRankingPage } from '@/features/applicants/components/applicant-ranking';

export const metadata = { title: 'AI xếp hạng ứng viên | Smart Career' };

export default function Page({ searchParams }: { searchParams: { jobId?: string } }) {
  return <ApplicantRankingPage initialJobId={searchParams.jobId} />;
}
