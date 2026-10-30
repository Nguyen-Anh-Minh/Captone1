import { Suspense } from 'react';
import { LoadingSkeleton } from '@/components/feedback/states';
import { PageHeader } from '@/components/layout/page-header';
import { JobSearch } from '@/features/jobs/components/job-search';

export const metadata = {
  title: 'Cơ hội Thực tập & Việc làm | Smart Career',
  description: 'Khám phá các vị trí thực tập và fresher công nghệ thông tin được gợi ý chính xác theo mô hình OKF',
};

export default function JobsPage() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
      <PageHeader
        title="Khám phá việc làm & kỳ thực tập"
        description="Danh sách vị trí tuyển dụng thực tế được liên tục đối sánh với hồ sơ năng lực của bạn."
      />
      <Suspense fallback={<LoadingSkeleton rows={4} />}>
        <JobSearch />
      </Suspense>
    </div>
  );
}
