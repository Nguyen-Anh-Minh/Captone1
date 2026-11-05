import { PageHeader } from '@/components/layout/page-header';
import { RoadmapPage } from '@/features/roadmap/components/roadmap-page';

export const metadata = { title: 'Lộ trình học | Smart Career' };

export default function Page() {
  return (
    <div className="space-y-6">
      <PageHeader title="Lộ trình học kỹ năng" description="Các kỹ năng còn thiếu so với việc làm bạn quan tâm, sắp theo thứ tự nên học." />
      <RoadmapPage />
    </div>
  );
}
