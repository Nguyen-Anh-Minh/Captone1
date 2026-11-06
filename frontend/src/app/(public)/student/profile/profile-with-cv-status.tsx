'use client';

import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useMyCvs } from '@/features/cvs/api/cvs-api';
import { ProfilePage } from '@/features/profile/components/profile-page';
import { profileKeys } from '@/features/profile/api/profile-api';

/** App-level composition keeps the profile and CV features independent. */
export function ProfileWithCvStatus() {
  const cvs = useMyCvs();
  const queryClient = useQueryClient();
  const latestParsedVersionId = cvs.data
    ?.flatMap((cv) => cv.versions ?? [])
    .filter((version) => version.parseStatus === 'PARSED')
    .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))[0]?.id ?? null;
  const hasParsedCv = Boolean(latestParsedVersionId);

  useEffect(() => {
    if (!latestParsedVersionId) return;
    // The CV status becomes PARSED just before the RabbitMQ consumer finishes syncing the profile.
    const first = setTimeout(() => void queryClient.invalidateQueries({ queryKey: profileKeys.mine }), 300);
    const second = setTimeout(() => void queryClient.invalidateQueries({ queryKey: profileKeys.mine }), 1500);
    return () => { clearTimeout(first); clearTimeout(second); };
  }, [latestParsedVersionId, queryClient]);

  return <ProfilePage hasParsedCv={hasParsedCv} sourceVersionId={latestParsedVersionId} />;
}
