import { ScCard } from '@/components/sc/card';
import { ScPage, ScPageTitle } from '@/components/sc/page';
import { JobSwitcher } from '@/features/employer-jobs/components/job-switcher';
import { TalentKeywordSearch, TalentSearch } from '@/features/talent/components/talent-search';

export const metadata = { title: 'Tìm ứng viên | Smart Career' };

/**
 * Talent search (VERIFIED_HIRING_PLAN §5, MASTER PROMPT ADDENDUM §10): by keyword across every industry, or ranked for
 * one job by its real requirements. Only students who opted in; anonymous until they engage.
 */
export default function Page({ searchParams }: { searchParams: { jobId?: string } }) {
  const jobId = searchParams.jobId ?? null;
  return (
    <ScPage className="space-y-6">
      <ScPageTitle title="Tìm ứng viên" description="Sinh viên đã cho phép được tìm thấy. Tên chỉ hiện khi họ nhận lời mời hoặc ứng tuyển." />
      <ScCard className="p-5 sm:p-7">
        <h2 className="mb-3 text-[18px] font-bold text-sc-primary">Tìm theo từ khóa</h2>
        <TalentKeywordSearch />
      </ScCard>
      <ScCard className="p-5 sm:p-7">
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-[18px] font-bold text-sc-primary">Xếp hạng theo tin tuyển dụng</h2>
            <p className="mt-1 text-[13px] text-sc-muted">Chọn một tin để xếp ứng viên theo yêu cầu thực tế của tin đó.</p>
          </div>
          <JobSwitcher jobId={jobId} />
        </div>
        <TalentSearch key={jobId ?? 'none'} jobId={jobId} />
      </ScCard>
    </ScPage>
  );
}
