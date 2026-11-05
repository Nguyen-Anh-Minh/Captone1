import { PageHeader } from '@/components/layout/page-header';
import { MyApplications } from '@/features/applications/components/my-applications';

export const metadata = { title: 'Đơn ứng tuyển | Smart Career' };

export default function Page() {
  return (
    <div className="space-y-6">
      <PageHeader title="Đơn ứng tuyển" description="Theo dõi trạng thái các đơn bạn đã nộp." />
      <MyApplications />
    </div>
  );
}
