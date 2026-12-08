'use client';

import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useMyJob } from '../api/employer-jobs-api';
import { newJobForm, toFormValues } from '../utils/job-form';
import { JobWizard } from './job-wizard';

/** Edit (PUT) an existing job in the 7-step wizard. */
export function EditJob({ jobId }: { jobId: string }) {
  const { job, ...query } = useMyJob(jobId);
  if (query.isPending) return <LoadingSkeleton rows={3} className="[&>div]:h-40" />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => query.refetch()} />;
  if (!job) return <ErrorState title="Không tìm thấy tin" message="Tin tuyển dụng không tồn tại hoặc không thuộc công ty của bạn." />;
  return <JobWizard key={job.id} jobId={job.id} initial={toFormValues(job)} heading="Chỉnh sửa tin tuyển dụng" />;
}

/** New job; `fromId` = "Nhân bản" an existing job (copy without its status, dates or applicants). */
export function NewJob({ fromId }: { fromId?: string }) {
  const { job, ...query } = useMyJob(fromId ?? '');
  if (!fromId) return <JobWizard heading="Tạo tin tuyển dụng" />;
  if (query.isPending) return <LoadingSkeleton rows={3} className="[&>div]:h-40" />;
  if (query.isError || !job) return <JobWizard heading="Tạo tin tuyển dụng" />;
  const copy = { ...toFormValues(job), title: `${job.title} (bản sao)`, deadline: newJobForm().deadline };
  return <JobWizard key={`copy-${job.id}`} initial={copy} heading="Nhân bản tin tuyển dụng" />;
}
