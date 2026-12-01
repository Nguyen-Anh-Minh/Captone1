import { ScPage, ScPageTitle } from '@/components/sc/page';
import { PendingJobs } from '@/features/admin-moderation/components/pending-jobs';

export const metadata = { title: 'Duyệt tin tuyển dụng | Smart Career' };

export default function Page() {
  return (
    <ScPage className="max-w-none space-y-6 lg:px-8">
      <ScPageTitle title="Duyệt tin tuyển dụng" description="Duyệt hoặc từ chối tin trước khi hiển thị cho ứng viên. Mỗi quyết định được ghi vào nhật ký hoạt động." />
      <PendingJobs />
    </ScPage>
  );
}
