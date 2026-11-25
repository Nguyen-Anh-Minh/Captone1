import { ScFab } from '@/components/sc/fab';
import { ScPage, ScPageTitle } from '@/components/sc/page';
import { MyInvitations } from '@/features/talent/components/my-invitations';
import { MyApplications } from '@/features/applications/components/my-applications';
import { SignedInGate } from '../../signed-in-gate';

export const metadata = { title: 'Đơn ứng tuyển | Smart Career' };

/** FE-1 layout (UI Design Document v1.2, 2.1.13) + FE-2 data from GET /applications/me. */
export default function Page() {
  return (
    <ScPage>
      <ScPageTitle title="Đơn ứng tuyển của tôi" className="mb-6" />
      <SignedInGate role="STUDENT">
        <MyInvitations />
        <MyApplications />
      </SignedInGate>
      <ScFab />
    </ScPage>
  );
}
