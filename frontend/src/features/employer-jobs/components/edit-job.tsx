'use client';

import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useMyJob } from '../api/employer-jobs-api';
import { toFormValues } from '../utils/job-form';
import { JobForm } from './job-form';

export function EditJob({ jobId }: { jobId: string }) {
  const { job, ...query } = useMyJob(jobId);

  if (query.isPending) return <LoadingSkeleton rows={3} className="[&>div]:h-40" />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => query.refetch()} />;
  if (!job) return <ErrorState title="Không tìm thấy tin" message="Tin tuyển dụng không tồn tại hoặc không thuộc công ty của bạn." />;

  return <JobForm jobId={job.id} initial={toFormValues(job)} />;
}
