import { ScFab } from '@/components/sc/fab';
import { ScPage } from '@/components/sc/page';
import { RoadmapPage } from '@/features/roadmap/components/roadmap-page';
import { SignedInGate } from '../../signed-in-gate';

export const metadata = { title: 'Lộ trình học kỹ năng | Smart Career' };

/** FE-1 layout (UI Design Document v1.2, 2.1.12) + FE-2 data from GET /students/me/roadmap. */
export default function Page() {
  return (
    <ScPage>
      <SignedInGate role="STUDENT">
        <RoadmapPage />
      </SignedInGate>
      <ScFab />
    </ScPage>
  );
}
