import { ScPage } from '@/components/sc/page';
import { PublicProfileView } from '@/features/public-profile/components/public-profile-view';

export const metadata = { title: 'Hồ sơ năng lực | Smart Career', robots: { index: false } };

/** Public competency profile shared by a student (VERIFIED_HIRING_PLAN §6). No sign-in needed. */
export default function Page({ params }: { params: { slug: string } }) {
  return (
    <ScPage className="max-w-[900px]">
      <PublicProfileView slug={params.slug} />
    </ScPage>
  );
}
