import { PageHeader } from '@/components/layout/page-header';
import { PendingJobs } from '@/features/admin-moderation/components/pending-jobs';

export const metadata = { title: 'Kiểm duyệt tin | Smart Career' };

export default function Page() {
  return (
    <div className="space-y-6">
      <PageHeader title="Kiểm duyệt tin tuyển dụng" description="Duyệt hoặc từ chối tin trước khi hiển thị cho ứng viên." />
      <PendingJobs />
    </div>
  );
}
