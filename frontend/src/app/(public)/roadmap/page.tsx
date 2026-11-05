import { RoadmapView } from '@/features/jobs/components/roadmap-view';

export const metadata = {
  title: 'Lộ trình học kỹ năng | Smart Career',
};

/** FE-1 — Career Roadmap theo UI Design Document v1.2, mục 2.1.12 (route mới /roadmap). */
export default function RoadmapPage() {
  return (
    <div className="bg-white">
      <RoadmapView />
    </div>
  );
}
