import Link from 'next/link';
import { PageHeader } from '@/components/layout/page-header';
import { EditJob } from '@/features/employer-jobs/components/edit-job';

export const metadata = { title: 'Sửa tin tuyển dụng | Smart Career' };

export default function Page({ params }: { params: { id: string } }) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Sửa tin tuyển dụng"
        description="Sửa tin đang tuyển sẽ cập nhật lại % phù hợp của ứng viên."
        breadcrumbs={
          <>
            <Link href="/employer" className="hover:text-main">
              Tin tuyển dụng
            </Link>{' '}
            / Sửa tin
          </>
        }
      />
      <EditJob jobId={params.id} />
    </div>
  );
}
