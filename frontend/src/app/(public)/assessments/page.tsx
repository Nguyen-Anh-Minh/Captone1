import { AssessmentsHome } from '@/features/assessments/components/assessments-home';
import { SignedInGate } from '../../signed-in-gate';

export const metadata = { title: 'Đánh giá kỹ năng | Smart Career' };

/** `?skill=<id>` (from the roadmap or a result page) lists that skill first. */
export default function Page({ searchParams }: { searchParams: { skill?: string } }) {
  const skill = Number(searchParams.skill);
  return (
    <div className="mx-auto max-w-[1000px] px-4 pb-24 pt-8 sm:px-6">
      <SignedInGate role="STUDENT">
        <AssessmentsHome focusSkillId={Number.isInteger(skill) && skill > 0 ? skill : null} />
      </SignedInGate>
    </div>
  );
}
