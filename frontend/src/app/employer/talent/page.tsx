import { ScCard } from '@/components/sc/card';
import { ScPage } from '@/components/sc/page';
import { JobSwitcher } from '@/features/employer-jobs/components/job-switcher';
import { TalentSearch } from '@/features/talent/components/talent-search';

export const metadata = { title: 'Tìm ứng viên | Smart Career' };

/** Talent search (VERIFIED_HIRING_PLAN §5): students who opted in, ranked by OKF, anonymous until they engage. */
export default function Page({ searchParams }: { searchParams: { jobId?: string } }) {
  const jobId = searchParams.jobId ?? null;
  return (
    <ScPage>
      <ScCard className="p-5 sm:p-8">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-[26px] font-bold text-sc-primary">Tìm ứng viên</h1>
            <p className="mt-1 text-[14px] text-sc-muted">Sinh viên đã cho phép được tìm thấy, xếp hạng theo OKF. Tên chỉ hiện khi họ nhận lời mời hoặc ứng tuyển.</p>
          </div>
          <JobSwitcher jobId={jobId} />
        </div>
        <TalentSearch key={jobId ?? 'none'} jobId={jobId} />
      </ScCard>
    </ScPage>
  );
}
