import { ScFab } from '@/components/sc/fab';
import { RoadmapPage } from '@/features/roadmap/components/roadmap-page';
import { SignedInGate } from '../../signed-in-gate';

export const metadata = { title: 'Lộ trình học kỹ năng | Smart Career' };

/** FE-1 layout (UI Design Document v1.2, 2.1.12) + FE-2 data from GET /students/me/roadmap. */
export default function Page() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <SignedInGate role="STUDENT">
        <RoadmapPage />
      </SignedInGate>
      <ScFab />
    </div>
  );
}
