'use client';

import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useMyProfile } from '../api/profile-api';
import { ProfileForm } from './profile-form';
import { SkillsSection } from './skills-section';

export function ProfilePage({ hasParsedCv, sourceVersionId }: { hasParsedCv: boolean; sourceVersionId: string | null }) {
  const profile = useMyProfile();

  if (profile.isPending) return <LoadingSkeleton rows={4} />;
  if (profile.isError) return <ErrorState message={profile.error.message} onRetry={() => profile.refetch()} />;

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        {/* key: reset uncontrolled inputs when the server copy changes */}
        <ProfileForm key={profile.dataUpdatedAt} profile={profile.data} />
        <SkillsSection
          skills={hasParsedCv ? profile.data.skills.filter((skill) => skill.sourceCvVersionId === sourceVersionId) : []}
          hasParsedCv={hasParsedCv}
        />
      </div>
    </div>
  );
}
