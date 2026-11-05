import Link from 'next/link';
import { PageHeader } from '@/components/layout/page-header';
import { JobForm } from '@/features/employer-jobs/components/job-form';

export const metadata = { title: 'Đăng tin tuyển dụng | Smart Career' };

export default function Page() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Xin chào,"
        description="Hãy cung cấp thông tin về đợt tuyển dụng sắp tới để chúng tôi hỗ trợ bạn tốt hơn."
        breadcrumbs={
          <>
            <Link href="/employer" className="hover:text-main">
              Tin tuyển dụng
            </Link>{' '}
            / Đăng tin mới
          </>
        }
      />
      <JobForm />
    </div>
  );
}
