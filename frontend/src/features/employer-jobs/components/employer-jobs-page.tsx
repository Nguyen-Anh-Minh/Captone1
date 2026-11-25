'use client';

import { useState } from 'react';
import { Briefcase } from 'lucide-react';
import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { statusLabel } from '@/components/feedback/status-badge';
import { useToast } from '@/components/feedback/toast';
import { ScBadge, type ScBadgeKind } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { formatDate, formatSalaryRange } from '@/utils/format';
import { useCloseJob, useMyJobs } from '../api/employer-jobs-api';
import { JOB_TYPE_LABEL, type EmployerJob, type JobStatus } from '../types';

const STATUS_KIND: Record<JobStatus, ScBadgeKind> = {
  DRAFT: 'neutral',
  PENDING: 'neutral',
  PUBLISHED: 'success',
  REJECTED: 'error',
  CLOSED: 'neutral',
};

/** "Tin đã đăng": the company's postings with applicants / edit / close (GET /companies/me/jobs). */
export function EmployerJobsPage() {
  const toast = useToast();
  const query = useMyJobs();
  const close = useCloseJob();
  const [closing, setClosing] = useState<EmployerJob | null>(null);

  function confirmClose() {
    if (!closing) return;
    close.mutate(closing.id, {
      onSuccess: () => {
        toast('Đã đóng tin tuyển dụng.', 'success');
        setClosing(null);
      },
      onError: (e) => toast(e.message, 'danger'),
    });
  }

  return (
    <section className="mt-10">
      <h2 className="text-[20px] font-bold text-sc-primary">Tin đã đăng</h2>

      {query.isPending ? (
        <LoadingSkeleton rows={3} className="mt-4" />
      ) : query.isError ? (
        <ErrorState className="mt-4" message={query.error.message} onRetry={() => query.refetch()} />
      ) : query.data.length === 0 ? (
        <ScCard className="mt-4 p-8 text-center">
          <Briefcase className="mx-auto h-7 w-7 text-sc-muted" strokeWidth={1.6} />
          <p className="mt-2 text-[15px] font-bold text-sc-ink">Chưa có tin tuyển dụng</p>
          <p className="mt-1 text-xs text-sc-muted">Điền “Nhu cầu tuyển dụng” ở trên để đăng tin đầu tiên.</p>
        </ScCard>
      ) : (
        <ul className="mt-4 space-y-3">
          {query.data.map((j) => (
            <li key={j.id}>
              <ScCard hoverable className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[16px] font-bold text-sc-title">{j.title}</h3>
                    <ScBadge kind={STATUS_KIND[j.status]} icon={null}>
                      {statusLabel('job', j.status)}
                    </ScBadge>
                    {(j.newApplicationCount ?? 0) > 0 && (
                      <ScBadge kind="match" icon={null}>
                        {j.newApplicationCount} đơn mới
                      </ScBadge>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-sc-muted">
                    {JOB_TYPE_LABEL[j.jobType]} · {j.location}
                    {j.isRemote ? ' · Remote' : ''} · {formatSalaryRange(j.salaryMin, j.salaryMax)} · Tạo ngày {formatDate(j.createdAt)}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <ScButton variant="primary" className="h-9 px-4 text-[13px]" href={`/employer/applicants?jobId=${j.id}`}>
                    Ứng viên ({j.applicationCount ?? 0})
                  </ScButton>
                  <ScButton variant="outline" className="h-9 px-4 text-[13px]" href={`/employer/jobs/${j.id}/edit`}>
                    Sửa
                  </ScButton>
                  {j.status !== 'CLOSED' && (
                    <ScButton variant="danger" className="h-9 px-4 text-[13px]" onClick={() => setClosing(j)}>
                      Đóng tin
                    </ScButton>
                  )}
                </div>
              </ScCard>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={closing !== null}
        title="Đóng tin tuyển dụng?"
        message={closing ? `Tin "${closing.title}" sẽ ngừng nhận hồ sơ mới. Ứng viên đã nộp vẫn được giữ lại.` : ''}
        confirmLabel="Đóng tin"
        danger
        loading={close.isPending}
        onConfirm={confirmClose}
        onCancel={() => setClosing(null)}
      />
    </section>
  );
}
