import { Suspense } from 'react';
import { ScPage } from '@/components/sc/page';
import { CvOnboardingPage } from '@/features/cv-onboarding/components/cv-onboarding-page';
import { SignedInGate } from '../../../../signed-in-gate';

export const metadata = { title: 'Tạo CV | Smart Career' };

export default function Page() {
  return (
    <ScPage>
      <SignedInGate role="STUDENT">
        <Suspense fallback={null}>
          <CvOnboardingPage />
        </Suspense>
      </SignedInGate>
    </ScPage>
  );
}
