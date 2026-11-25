import { PageHeader } from '@/components/layout/page-header';
import { AdminDashboard } from '@/features/admin-stats/components/admin-dashboard';
import { QueueHealth } from '@/features/admin-stats/components/queue-health';

export const metadata = { title: 'Quản trị | Smart Career' };

export default function Page() {
  return (
    <div className="space-y-6">
      <PageHeader title="Tổng quan hệ thống" description="Số liệu người dùng, tin tuyển dụng, ứng tuyển và hoạt động AI." />
      <AdminDashboard />
      <QueueHealth />
    </div>
  );
}
