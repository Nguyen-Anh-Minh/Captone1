import { PageHeader } from '@/components/layout/page-header';
import { CompaniesReview } from '@/features/admin-companies/components/companies-review';

export const metadata = { title: 'Duyệt công ty | Smart Career' };

export default function Page() {
  return (
    <div className="space-y-6">
      <PageHeader title="Duyệt công ty" description="Nhà tuyển dụng mới chỉ đăng tin được sau khi công ty được duyệt." />
      <CompaniesReview />
    </div>
  );
}
