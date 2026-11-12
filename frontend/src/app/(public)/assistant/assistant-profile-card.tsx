'use client';

import Link from 'next/link';
import { ScCard } from '@/components/sc/card';
import { useMyApplications } from '@/features/applications/api/applications-api';
import { useMyProfile } from '@/features/profile/api/profile-api';

/** "Hồ sơ của bạn" beside the assistant (Figma 9): what the assistant reads — skills from the CV, applications. */
export function AssistantProfileCard() {
  const profile = useMyProfile();
  const applications = useMyApplications();
  if (!profile.data) return null;
  const skills = profile.data.skills.slice(0, 8);

  return (
    <ScCard className="p-5">
      <h2 className="text-[18px] font-bold text-sc-primary">Hồ sơ của bạn</h2>
      {profile.data.headline && <p className="mt-2 text-[14px] font-semibold text-sc-title">{profile.data.headline}</p>}
      <p className="mt-1 text-[12px] text-sc-muted">
        {profile.data.skills.length} kỹ năng từ CV · {applications.data?.length ?? 0} đơn ứng tuyển
      </p>
      {skills.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {skills.map((s) => (
            <li key={s.id} className="rounded-full bg-sc-success-bg px-3 py-0.5 text-[12px] font-medium text-sc-success-text">{s.name}</li>
          ))}
        </ul>
      )}
      <Link href="/student/profile" className="mt-3 inline-block text-[13px] font-semibold text-sc-primary hover:underline">Xem hồ sơ →</Link>
    </ScCard>
  );
}
