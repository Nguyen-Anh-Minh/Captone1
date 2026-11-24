'use client';

import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { ScBadge } from '@/components/sc/badge';
import { useCurrentUser } from '@/features/auth/api/auth-api';
import { useSkillLevels } from '@/features/assessments/api/assessments-api';
import { assessmentKeys } from '@/features/assessments/api/keys';
import { useMyCvs } from '@/features/cvs/api/cvs-api';
import { ProfilePage } from '@/features/profile/components/profile-page';
import { profileKeys, useMyProfile } from '@/features/profile/api/profile-api';
import { DiscoverableToggle } from '@/features/talent/components/discoverable-toggle';

/** App-level composition keeps the profile and CV features independent. */
export function ProfileWithCvStatus() {
  const cvs = useMyCvs();
  const levels = useSkillLevels();
  const me = useCurrentUser();
  const profile = useMyProfile();
  const levelBySkill = new Map((levels.data?.skills ?? []).map((s) => [s.skillId, s]));
  const queryClient = useQueryClient();
  const latestParsedVersionId = cvs.data
    ?.flatMap((cv) => cv.versions ?? [])
    .filter((version) => version.parseStatus === 'PARSED')
    .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))[0]?.id ?? null;
  const hasParsedCv = Boolean(latestParsedVersionId);

  useEffect(() => {
    if (!latestParsedVersionId) return;
    // The CV status becomes PARSED just before the RabbitMQ consumer finishes syncing the profile.
    const refetch = () => {
      void queryClient.invalidateQueries({ queryKey: profileKeys.mine });
      void queryClient.invalidateQueries({ queryKey: assessmentKeys.levels });
    };
    const first = setTimeout(refetch, 300);
    const second = setTimeout(refetch, 1500);
    return () => { clearTimeout(first); clearTimeout(second); };
  }, [latestParsedVersionId, queryClient]);

  const assessed = (levels.data?.skills ?? []).filter((s) => s.level.status === 'ASSESSED').length;
  const total = levels.data?.skills.length ?? 0;

  return (
    <div className="space-y-4">
    <DiscoverableToggle value={profile.data?.discoverable ?? false} hasParsedCv={hasParsedCv} />
    <ProfilePage
      hasParsedCv={hasParsedCv}
      sourceVersionId={latestParsedVersionId}
      identity={me.data ? { name: me.data.fullName, email: me.data.email } : undefined}
      skillsSummary={total > 0 ? `Đã đánh giá ${assessed}/${total}` : undefined}
      skillExtra={(skillId) => {
        const entry = levelBySkill.get(skillId);
        if (!entry) return null;
        const done = entry.level.status === 'ASSESSED';
        return (
          <span className="inline-flex items-center gap-1.5">
            {done ? (
              <ScBadge kind={entry.level.value ? 'success' : 'score'} icon={null}>Level {entry.level.value}/5</ScBadge>
            ) : (
              <ScBadge kind="match" icon={null}>Chưa đánh giá</ScBadge>
            )}
            {entry.assessmentAvailable && (
              <Link href={`/assessments?skill=${skillId}`} className="text-[12px] font-semibold text-sc-primary hover:underline">
                {done ? 'Lại' : 'Đánh giá'}
              </Link>
            )}
          </span>
        );
      }}
    />
    </div>
  );
}
