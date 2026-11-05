import Link from 'next/link';
import { PageHeader } from '@/components/layout/page-header';
import { ApplicantsList } from '@/features/applicants/components/applicants-list';
import { JobSwitcher } from '@/features/employer-jobs/components/job-switcher';

export const metadata = { title: 'Đơn ứng viên | Smart Career' };

export default function Page({ params }: { params: { id: string } }) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Các ứng viên đã tìm được"
        breadcrumbs={
          <>
            <Link href="/employer" className="hover:text-main">
              Tin tuyển dụng
            </Link>{' '}
            / Ứng viên
          </>
        }
      />
      <div className="space-y-5 rounded-card border border-border bg-surface p-6 shadow-subtle">
        <JobSwitcher jobId={params.id} />
        <ApplicantsList jobId={params.id} />
      </div>
    </div>
  );
}
