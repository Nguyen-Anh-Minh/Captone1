import { ScPage } from '@/components/sc/page';
import { SkillTrendsPage } from '@/features/market/components/skill-trends-page';

export const metadata = { title: 'Xu hướng kỹ năng | Smart Career' };

/** OBJ-09/10: trends and forecasts from real dated job postings (public; "Gợi ý cho bạn" appears for signed-in candidates). */
export default function Page() {
  return (
    <ScPage>
      <SkillTrendsPage />
    </ScPage>
  );
}
