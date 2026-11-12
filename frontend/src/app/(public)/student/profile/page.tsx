import { ScPage } from '@/components/sc/page';
import { ProfileWithCvStatus } from './profile-with-cv-status';

export const metadata = { title: 'Hồ sơ | Smart Career' };

export default function Page() {
  return (
    <ScPage>
      <ProfileWithCvStatus />
    </ScPage>
  );
}
