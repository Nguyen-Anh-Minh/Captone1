import { PageHeader } from '@/components/layout/page-header';
import { FirstJobApplicants } from '@/features/employer-jobs/components/job-switcher';

export const metadata = { title: 'Ứng viên | Smart Career' };

export default function Page() {
  return (
    <div className="space-y-6">
      <PageHeader title="Ứng viên" description="Chọn một tin tuyển dụng để xem ứng viên." />
      <FirstJobApplicants />
    </div>
  );
}
