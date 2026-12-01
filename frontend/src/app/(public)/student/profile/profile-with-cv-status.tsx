'use client';

import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useCurrentUser } from '@/features/auth/api/auth-api';
import { assessmentKeys } from '@/features/assessments/api/keys';
import { useMyCvs } from '@/features/cvs/api/cvs-api';
import { ProfilePage } from '@/features/profile/components/profile-page';
import { profileKeys, useMyProfile } from '@/features/profile/api/profile-api';
import { DiscoverableToggle } from '@/features/talent/components/discoverable-toggle';
import { PublicProfileToggle } from '@/features/public-profile/components/public-profile-toggle';

/** App-level composition keeps the profile and CV features independent. */
export function ProfileWithCvStatus() {
  const cvs = useMyCvs();
  const me = useCurrentUser();
  const profile = useMyProfile();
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

  return (
    <>
    {/* No per-skill check status on the profile (PO request 2, 2026-11-28): checking knowledge lives on /assessments. */}
    <ProfilePage
      hasParsedCv={hasParsedCv}
      sourceVersionId={latestParsedVersionId}
      identity={me.data ? { name: me.data.fullName, email: me.data.email } : undefined}
    />
    {/* Sharing settings: below the profile instead of above the hero, where they pushed the page down. */}
    <section className="mx-auto mt-2 max-w-[1200px] px-4 pb-20 sm:px-6" aria-label="Chia sẻ hồ sơ">
      <h2 className="text-[20px] font-bold text-sc-primary">Chia sẻ hồ sơ với nhà tuyển dụng</h2>
      <p className="mt-1 text-[13px] text-sc-muted">Bạn quyết định ai được thấy gì; tắt bất cứ lúc nào.</p>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <DiscoverableToggle value={profile.data?.discoverable ?? false} hasParsedCv={hasParsedCv} />
        <PublicProfileToggle />
      </div>
    </section>
    </>
  );
}
