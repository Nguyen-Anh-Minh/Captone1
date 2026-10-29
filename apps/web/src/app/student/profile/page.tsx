import { PageHeader } from '@/components/layout/page-header';
import { ProfilePage } from '@/features/profile/components/profile-page';

export const metadata = { title: 'Hồ sơ | Smart Career' };

export default function Page() {
  return (
    <div className="space-y-6">
      <PageHeader title="Hồ sơ của tôi" description="Thông tin và kỹ năng giúp hệ thống gợi ý việc làm phù hợp." />
      <ProfilePage />
    </div>
  );
}
