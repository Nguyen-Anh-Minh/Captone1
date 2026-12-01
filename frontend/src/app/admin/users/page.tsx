import { Suspense } from 'react';
import { LoadingSkeleton } from '@/components/feedback/states';
import { UsersAdmin } from '@/features/admin-users/components/users-admin';

export const metadata = { title: 'Quản lý người dùng | Smart Career' };

/** useSearchParams (filters from dashboard links) needs a Suspense boundary in the App Router. */
export default function Page() {
  return (
    <Suspense fallback={<LoadingSkeleton rows={6} className="m-8 [&>div]:h-14" />}>
      <UsersAdmin />
    </Suspense>
  );
}
