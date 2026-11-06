import { ScFab } from '@/components/sc/fab';
import { MyApplications } from '@/features/applications/components/my-applications';
import { SignedInGate } from '../../signed-in-gate';

export const metadata = { title: 'Đơn ứng tuyển | Smart Career' };

/** FE-1 layout (UI Design Document v1.2, 2.1.13) + FE-2 data from GET /applications/me. */
export default function Page() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-extrabold text-sc-ink">Đơn ứng tuyển của tôi</h1>
      <SignedInGate role="STUDENT">
        <MyApplications />
      </SignedInGate>
      <ScFab />
    </div>
  );
}
