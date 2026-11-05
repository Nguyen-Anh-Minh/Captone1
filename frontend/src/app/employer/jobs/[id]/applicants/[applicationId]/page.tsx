import Link from 'next/link';
import { PageHeader } from '@/components/layout/page-header';
import { ApplicantDetail } from '@/features/applicants/components/applicant-detail';
import { JobTitle } from '@/features/employer-jobs/components/job-switcher';

export const metadata = { title: 'Chi tiết ứng viên | Smart Career' };

export default function Page({ params }: { params: { id: string; applicationId: string } }) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Chi tiết ứng viên"
        breadcrumbs={
          <>
            <Link href="/employer" className="hover:text-main">
              Tin tuyển dụng
            </Link>{' '}
            /{' '}
            <Link href={`/employer/jobs/${params.id}/applicants`} className="hover:text-main">
              <JobTitle jobId={params.id} />
            </Link>{' '}
            / Ứng viên
          </>
        }
      />
      <ApplicantDetail jobId={params.id} applicationId={params.applicationId} />
    </div>
  );
}
