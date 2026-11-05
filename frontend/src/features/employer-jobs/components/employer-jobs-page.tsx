'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Briefcase, Pencil, Plus, Users, XCircle } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { StatusBadge } from '@/components/feedback/status-badge';
import { useToast } from '@/components/feedback/toast';
import { Button } from '@/components/ui/button';
import { DataTable, type Column } from '@/components/ui/data-table';
import { ConfirmDialog } from '@/components/ui/dialog';
import { formatDate, formatSalaryRange } from '@/utils/format';
import { useCloseJob, useMyJobs } from '../api/employer-jobs-api';
import { JOB_TYPE_LABEL, type EmployerJob, type JobStatus } from '../types';

const SUMMARY: { label: string; statuses: JobStatus[] }[] = [
  { label: 'Đang tuyển', statuses: ['PUBLISHED'] },
  { label: 'Chờ duyệt', statuses: ['PENDING', 'DRAFT'] },
  { label: 'Bị từ chối', statuses: ['REJECTED'] },
  { label: 'Đã đóng', statuses: ['CLOSED'] },
];

/** Employer home: the company's job postings with edit / close / applicants actions. */
export function EmployerJobsPage() {
  const router = useRouter();
  const toast = useToast();
  const query = useMyJobs();
  const close = useCloseJob();
  const [closing, setClosing] = useState<EmployerJob | null>(null);

  if (query.isPending) return <LoadingSkeleton rows={4} />;
  if (query.isError) {
    const noCompany = query.error.message.toLowerCase().includes('company not found');
    return (
      <ErrorState
        title={noCompany ? 'Tài khoản chưa có công ty' : undefined}
        message={noCompany ? 'Hãy tạo thông tin công ty trước khi đăng tin.' : query.error.message}
        onRetry={() => query.refetch()}
      />
    );
  }

  const jobs = query.data;

  const columns: Column<EmployerJob>[] = [
    {
      key: 'title',
      header: 'Vị trí',
      cell: (j) => (
        <div>
          <p className="font-semibold text-main">{j.title}</p>
          <p className="text-xs text-muted">
            {JOB_TYPE_LABEL[j.jobType]} · {j.location}
            {j.isRemote ? ' · Remote' : ''}
          </p>
        </div>
      ),
    },
    { key: 'salary', header: 'Mức lương', cell: (j) => <span className="text-xs">{formatSalaryRange(j.salaryMin, j.salaryMax)}</span> },
    { key: 'created', header: 'Ngày tạo', cell: (j) => <span className="text-xs">{formatDate(j.createdAt)}</span> },
    { key: 'status', header: 'Trạng thái', cell: (j) => <StatusBadge kind="job" status={j.status} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Thao tác</span>,
      align: 'right',
      cell: (j) => (
        <div className="flex justify-end gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={() => router.push(`/employer/jobs/${j.id}/applicants`)}
            leftIcon={<Users className="h-3.5 w-3.5" />}
          >
            Ứng viên
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Sửa tin ${j.title}`}
            onClick={() => router.push(`/employer/jobs/${j.id}/edit`)}
            leftIcon={<Pencil className="h-3.5 w-3.5" />}
          >
            Sửa
          </Button>
          {j.status !== 'CLOSED' && (
            <Button
              size="sm"
              variant="ghost"
              className="text-danger hover:text-danger"
              onClick={() => setClosing(j)}
              leftIcon={<XCircle className="h-3.5 w-3.5" />}
            >
              Đóng
            </Button>
          )}
        </div>
      ),
    },
  ];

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
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-4">
        {SUMMARY.map((s) => (
          <div key={s.label} className="rounded-card border border-primary/30 bg-surface px-4 py-4 text-center shadow-subtle">
            <p className="text-sm text-muted">{s.label}</p>
            <p className="mt-1 text-2xl font-bold text-navy-800">{jobs.filter((j) => s.statuses.includes(j.status)).length}</p>
          </div>
        ))}
      </div>

      {jobs.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="h-5 w-5" strokeWidth={1.5} />}
          title="Chưa có tin tuyển dụng"
          description="Đăng tin đầu tiên để bắt đầu nhận hồ sơ ứng viên."
          action={
            <Button size="sm" onClick={() => router.push('/employer/jobs/new')} leftIcon={<Plus className="h-4 w-4" />}>
              Đăng tin tuyển dụng
            </Button>
          }
        />
      ) : (
        <DataTable caption="Tin tuyển dụng của công ty" columns={columns} rows={jobs} rowKey={(j) => j.id} />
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
    </div>
  );
}
