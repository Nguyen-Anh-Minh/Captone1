import { Suspense } from 'react';
import { LoadingSkeleton } from '@/components/feedback/states';
import { JobSearch } from '@/features/jobs/components/job-search';

export const metadata = { title: 'Việc làm | Smart Career' };

export default function JobsPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Việc làm</h1>
      <Suspense fallback={<LoadingSkeleton />}>
        <JobSearch />
      </Suspense>
    </div>
  );
}
