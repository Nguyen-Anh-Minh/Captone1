import { ScCard } from '@/components/sc/card';
import { ScPage } from '@/components/sc/page';
import { ApplicantsList } from '@/features/applicants/components/applicants-list';
import { JobSwitcher } from '@/features/employer-jobs/components/job-switcher';

export const metadata = { title: 'Ứng viên | Smart Career' };

/** FE-1 layout (UI Design Document v1.2, 2.1.16) + FE-2 data from GET /companies/me/jobs/:jobId/applications. */
export default function Page({ searchParams }: { searchParams: { jobId?: string } }) {
  const jobId = searchParams.jobId ?? null;
  return (
    <ScPage>
      <ScCard className="p-5 sm:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[26px] font-bold text-sc-primary">Các ứng viên đã tìm được</h1>
          <p className="mt-1 text-[14px] text-sc-muted">Xếp hạng theo độ phù hợp kỹ năng với tin tuyển dụng của bạn.</p>
        </div>
        <JobSwitcher jobId={jobId} />
      </div>
      <ApplicantsList key={jobId ?? 'none'} jobId={jobId} />
      </ScCard>
    </ScPage>
  );
}
