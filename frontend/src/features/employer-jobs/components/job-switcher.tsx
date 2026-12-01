'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { SkeletonItem } from '@/components/feedback/states';
import { ScField, ScSelect } from '@/components/sc/field';
import { useMyJobs } from '../api/employer-jobs-api';

/**
 * "Chọn tin" (UI Design Document v1.2, 2.1.16.2): the selected job lives in ?jobId=.
 * Without one, the job with the most new (then total) applications is selected, so HR does not land on an empty list.
 */
export function JobSwitcher({ jobId }: { jobId: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const query = useMyJobs();
  const first = [...(query.data ?? [])].sort((a, b) =>
    (b.newApplicationCount ?? 0) - (a.newApplicationCount ?? 0) || (b.applicationCount ?? 0) - (a.applicationCount ?? 0))[0]?.id;

  useEffect(() => {
    if (!jobId && first) router.replace(`${pathname}?jobId=${first}`);
  }, [jobId, first, pathname, router]);

  if (query.isPending) return <SkeletonItem className="h-10 w-full sm:w-80" />;
  if (query.isError) return <p className="text-sm text-sc-danger-text">Không tải được danh sách tin: {query.error.message}</p>;
  if (query.data.length === 0) {
    return (
      <p className="text-sm text-sc-muted">
        Chưa có tin tuyển dụng.{' '}
        <Link href="/employer/jobs/new" className="font-semibold text-sc-primary hover:underline">
          Đăng tin
        </Link>{' '}
        để bắt đầu nhận hồ sơ.
      </p>
    );
  }

  return (
    <ScField label="Chọn tin" htmlFor="job-switcher" className="w-full sm:w-80">
      <ScSelect id="job-switcher" value={jobId ?? ''} onChange={(e) => router.push(`${pathname}?jobId=${e.target.value}`)}>
        {query.data.map((j) => (
          <option key={j.id} value={j.id}>
            {j.title} — {j.location}{j.applicationCount ? ` (${j.applicationCount} đơn)` : ''}
          </option>
        ))}
      </ScSelect>
    </ScField>
  );
}
