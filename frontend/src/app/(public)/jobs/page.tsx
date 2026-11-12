import { Suspense } from 'react';
import { LoadingSkeleton } from '@/components/feedback/states';
import { JobSearch } from '@/features/jobs/components/job-search';

export const metadata = {
  title: 'Việc làm tốt nhất | Smart Career',
  description: 'Danh sách việc làm tốt nhất kèm độ phù hợp hồ sơ và kỹ năng còn thiếu.',
};

/** FE-1 — Job Search theo UI Design Document v1.2, mục 2.1.9. */
export default function JobsPage() {
  return (
    <div className="min-h-full bg-sc-page">
      <Suspense
        fallback={
          <div className="mx-auto max-w-[1200px] px-4 pb-24 pt-8 sm:px-6">
            <LoadingSkeleton rows={4} />
          </div>
        }
      >
        <JobSearch />
      </Suspense>
    </div>
  );
}
