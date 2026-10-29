'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { FormEvent } from 'react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/field';
import { useJobs } from '../api/jobs-api';
import { JobCard } from './job-card';

/** Keyword search; the query lives in the URL (?q=) so results are shareable (ARCHITECTURE §3.4). */
export function JobSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const q = useSearchParams().get('q') ?? '';
  const jobs = useJobs({ q });

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = String(new FormData(e.currentTarget).get('q') ?? '').trim();
    router.push(value ? `${pathname}?q=${encodeURIComponent(value)}` : pathname);
  }

  return (
    <div className="space-y-6">
      <form onSubmit={submit} className="flex gap-2" role="search">
        <label htmlFor="q" className="sr-only">Từ khoá</label>
        <Input id="q" name="q" defaultValue={q} key={q} placeholder="Vị trí, kỹ năng hoặc từ khoá" />
        <Button type="submit">Tìm</Button>
      </form>
      {jobs.isPending && <LoadingSkeleton />}
      {jobs.isError && <ErrorState message={jobs.error.message} onRetry={() => jobs.refetch()} />}
      {jobs.isSuccess && jobs.data.items.length === 0 && (
        <EmptyState title="Không có việc làm phù hợp" description="Thử từ khoá khác hoặc bỏ bớt điều kiện." />
      )}
      {jobs.isSuccess && jobs.data.items.length > 0 && (
        <div className="space-y-3">
          <p className="text-sm text-slate-500">{jobs.data.total} việc làm</p>
          {jobs.data.items.map((job) => <JobCard key={job.id} job={job} />)}
        </div>
      )}
    </div>
  );
}
