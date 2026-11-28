import { Suspense } from 'react';
import { LoadingSkeleton } from '@/components/feedback/states';
import { ScPage } from '@/components/sc/page';
import { CareerPage } from '@/features/career/components/career-page';
import { SignedInGate } from '../../signed-in-gate';

export const metadata = { title: 'Bản đồ nghề nghiệp | Smart Career' };

export default function Page() {
  return (
    <ScPage>
      <SignedInGate role="STUDENT">
        <Suspense fallback={<LoadingSkeleton rows={4} />}>
          <CareerPage />
        </Suspense>
      </SignedInGate>
    </ScPage>
  );
}
