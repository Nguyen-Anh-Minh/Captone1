import Link from 'next/link';
import { Building2 } from 'lucide-react';
import { ScFab } from '@/components/sc/fab';
import { EmployerJobsPage } from '@/features/employer-jobs/components/employer-jobs-page';
import { JobForm } from '@/features/employer-jobs/components/job-form';

export const metadata = { title: 'Đăng tin tuyển dụng | Smart Career' };

/**
 * FE-1 layout (UI Design Document v1.2, 2.1.15 "Xin chào, / Nhu cầu tuyển dụng") with FE-2 data:
 * the form posts to POST /companies/me/jobs and "Tin đã đăng" lists GET /companies/me/jobs.
 */
export default function Page() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-24 pt-8 sm:px-6">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[26px] font-bold text-sc-primary">Xin chào,</h1>
          <p className="mt-1 text-sm text-sc-muted">
            Cho hệ thống biết nhu cầu tuyển dụng của bạn để nhận gợi ý ứng viên phù hợp nhất.
          </p>
        </div>
        <Link href="/employer/company" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-sc-primary hover:underline">
          <Building2 className="h-4 w-4" />
          Thông tin công ty
        </Link>
      </div>
      <JobForm />
      <EmployerJobsPage />
      <ScFab />
    </div>
  );
}
