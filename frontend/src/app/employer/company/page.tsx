import { PageHeader } from '@/components/layout/page-header';
import { CompanyForm } from '@/features/company/components/company-form';

export const metadata = { title: 'Thông tin công ty | Smart Career' };

export default function Page() {
  return (
    <div className="space-y-6">
      <PageHeader title="Thông tin công ty" description="Thông tin hiển thị cho ứng viên trên các tin tuyển dụng." />
      <CompanyForm />
    </div>
  );
}
