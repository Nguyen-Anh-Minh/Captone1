import { ScPage } from '@/components/sc/page';
import { CvReviewPage } from '@/features/profile/components/cv-review-page';
import { SignedInGate } from '../../../../signed-in-gate';

export const metadata = { title: 'Xem lại dữ liệu CV | Smart Career' };

export default function Page() {
  return (
    <ScPage>
      <SignedInGate role="STUDENT">
        <CvReviewPage />
      </SignedInGate>
    </ScPage>
  );
}
