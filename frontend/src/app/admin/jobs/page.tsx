import { Suspense } from 'react';
import { LoadingSkeleton } from '@/components/feedback/states';
import { JobsAdmin } from '@/features/admin-jobs/components/jobs-admin';

export const metadata = { title: 'Quản lý tin tuyển dụng | Smart Career' };

export default function Page() {
  return (
    <Suspense fallback={<LoadingSkeleton rows={6} className="m-8 [&>div]:h-14" />}>
      <JobsAdmin />
    </Suspense>
  );
}
