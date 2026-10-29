import { EmptyState } from '@/components/feedback/states';

export default function Page() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Nhà tuyển dụng</h1>
      <EmptyState title="Đang xây dựng" description="Các chức năng sẽ được thêm ở Phase 5." />
    </div>
  );
}
