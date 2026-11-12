import { AssessmentAttemptView } from '@/features/assessments/components/assessment-attempt';
import { SignedInGate } from '../../../signed-in-gate';

export const metadata = { title: 'Bài đánh giá kỹ năng | Smart Career' };

export default function Page({ params }: { params: { attemptId: string } }) {
  return (
    <div className="mx-auto max-w-[860px] px-4 pb-24 pt-8 sm:px-6">
      <SignedInGate role="STUDENT">
        <AssessmentAttemptView id={params.attemptId} />
      </SignedInGate>
    </div>
  );
}
