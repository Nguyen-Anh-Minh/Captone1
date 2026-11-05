import Link from 'next/link';
import { Plus } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { EmployerJobsPage } from '@/features/employer-jobs/components/employer-jobs-page';

export const metadata = { title: 'Tuyển dụng | Smart Career' };

export default function Page() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Quản lý tin tuyển dụng"
        description="Đăng tin, theo dõi trạng thái duyệt và xem ứng viên của từng tin."
        actions={
          <Link
            href="/employer/jobs/new"
            className="inline-flex min-h-[38px] items-center gap-2 rounded-control bg-primary px-4 text-sm font-medium text-white shadow-subtle transition-colors hover:bg-primary-hover"
          >
            <Plus className="h-4 w-4" />
            Đăng tin tuyển dụng
          </Link>
        }
      />
      <EmployerJobsPage />
    </div>
  );
}
