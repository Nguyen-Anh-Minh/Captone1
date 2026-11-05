'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { EmptyState, ErrorState, LoadingSkeleton, SkeletonItem } from '@/components/feedback/states';
import { Select } from '@/components/ui/field';
import { useMyJobs } from '../api/employer-jobs-api';

/** "Chọn tin" dropdown above the applicants list (Figma frame 11). */
export function JobSwitcher({ jobId }: { jobId: string }) {
  const router = useRouter();
  const query = useMyJobs();

  if (query.isPending) return <SkeletonItem className="h-10 w-full" />;
  if (query.isError) return <p className="text-sm text-danger">Không tải được danh sách tin: {query.error.message}</p>;

  return (
    <div className="space-y-1.5">
      <label htmlFor="job-switcher" className="block text-sm font-medium text-main">
        Chọn tin
      </label>
      <Select
        id="job-switcher"
        value={jobId}
        onChange={(e) => router.push(`/employer/jobs/${e.target.value}/applicants`)}
        className="text-base"
      >
        {!query.data.some((j) => j.id === jobId) && <option value={jobId}>—</option>}
        {query.data.map((j) => (
          <option key={j.id} value={j.id}>
            {j.title} · {j.location}
          </option>
        ))}
      </Select>
    </div>
  );
}

/** Title of one of the company's jobs, for breadcrumbs. */
export function JobTitle({ jobId }: { jobId: string }) {
  const query = useMyJobs();
  return <>{query.data?.find((j) => j.id === jobId)?.title ?? 'Tin tuyển dụng'}</>;
}

/** /employer/applicants: open the newest job's applicants, or explain there is none. */
export function FirstJobApplicants() {
  const router = useRouter();
  const query = useMyJobs();
  const first = query.data?.[0];

  useEffect(() => {
    if (first) router.replace(`/employer/jobs/${first.id}/applicants`);
  }, [first, router]);

  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => query.refetch()} />;
  if (query.isPending || first) return <LoadingSkeleton rows={3} />;
  return <EmptyState title="Chưa có tin tuyển dụng" description="Đăng tin trước để nhận hồ sơ ứng viên." />;
}
