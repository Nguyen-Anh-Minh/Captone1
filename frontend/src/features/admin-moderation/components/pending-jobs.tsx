'use client';

import { useState } from 'react';
import { Building2, ChevronDown, MapPin, ShieldCheck, Wallet } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { StatusBadge } from '@/components/feedback/status-badge';
import { useToast } from '@/components/feedback/toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Textarea } from '@/components/ui/field';
import { cn } from '@/utils/cn';
import { formatDate, formatSalaryRange } from '@/utils/format';
import { useModerateJob, usePendingJobs, type PendingJob } from '../api/moderation-api';

const JOB_TYPE_LABEL: Record<PendingJob['jobType'], string> = {
  INTERNSHIP: 'Thực tập',
  FRESHER: 'Fresher',
  PART_TIME: 'Bán thời gian',
  JUNIOR: 'Junior',
  MIDDLE: 'Middle',
  SENIOR: 'Senior',
};
const MAX_REASON = 500;

/** Admin "Kiểm duyệt tin" (AD-04): approve or reject pending job postings, oldest first. */
export function PendingJobs() {
  const query = usePendingJobs();
  const [rejecting, setRejecting] = useState<PendingJob | null>(null);

  if (query.isPending) return <LoadingSkeleton rows={3} className="[&>div]:h-28" />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => query.refetch()} />;
  if (query.data.length === 0) {
    return (
      <EmptyState
        icon={<ShieldCheck className="h-5 w-5" strokeWidth={1.5} />}
        title="Không có tin nào chờ duyệt"
        description="Tin tuyển dụng mới của doanh nghiệp sẽ xuất hiện tại đây."
      />
    );
  }

  return (
    <>
      <ul className="space-y-4">
        {query.data.map((job) => (
          <PendingJobCard key={job.id} job={job} onReject={() => setRejecting(job)} />
        ))}
      </ul>
      <RejectDialog job={rejecting} onClose={() => setRejecting(null)} />
    </>
  );
}

function PendingJobCard({ job, onReject }: { job: PendingJob; onReject: () => void }) {
  const toast = useToast();
  const moderate = useModerateJob();
  const [open, setOpen] = useState(false);

  function approve() {
    moderate.mutate(
      { id: job.id, action: 'APPROVE', contentHash: job.contentHash },
      { onSuccess: () => toast(`Đã duyệt và công bố tin "${job.title}".`, 'success'), onError: (e) => toast(e.message, 'danger') },
    );
  }

  return (
    <li className="rounded-2xl border border-sc-input-line/25 bg-white shadow-[0_1px_3px_rgba(21,49,120,0.05)] p-5 shadow-subtle">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-[18px] font-bold text-sc-primary">{job.title}</h3>
            <Badge tone="neutral">{JOB_TYPE_LABEL[job.jobType]}</Badge>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
            <span className="inline-flex items-center gap-1">
              <Building2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              {job.company.name}
              <StatusBadge kind="company" status={job.company.verificationStatus} />
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" strokeWidth={1.5} />
              {job.location}
              {job.isRemote ? ' · Remote' : ''}
            </span>
            <span className="inline-flex items-center gap-1">
              <Wallet className="h-3.5 w-3.5" strokeWidth={1.5} />
              {formatSalaryRange(job.salaryMin, job.salaryMax)}
            </span>
            <span>Gửi ngày {formatDate(job.createdAt)}</span>
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button size="sm" variant="ghost" className="text-danger hover:text-danger" onClick={onReject} disabled={moderate.isPending}>
            Từ chối
          </Button>
          <Button size="sm" onClick={approve} loading={moderate.isPending}>
            Duyệt & công bố
          </Button>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary-blue cursor-pointer"
      >
        {open ? 'Ẩn nội dung tin' : 'Xem nội dung tin'}
        <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="mt-3 grid grid-cols-2 gap-4 rounded-control bg-sc-page p-4 text-sm">
          <Section title="Mô tả công việc" text={job.description} />
          <Section title="Yêu cầu" text={job.requirements} />
          {job.benefits && <Section title="Quyền lợi" text={job.benefits} />}
          {job.skills.length > 0 && (
            <div>
              <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Kỹ năng</h4>
              <div className="flex flex-wrap gap-1.5">
                {job.skills.map((s) => (
                  <Badge key={s.skillId} tone={s.requirement === 'REQUIRED' ? 'primary' : 'neutral'}>
                    {s.skill.canonicalName}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

function Section({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{title}</h4>
      <p className="whitespace-pre-line text-sc-ink">{text}</p>
    </div>
  );
}

function RejectDialog({ job, onClose }: { job: PendingJob | null; onClose: () => void }) {
  const toast = useToast();
  const moderate = useModerateJob();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();

  function close() {
    setReason('');
    setError(undefined);
    onClose();
  }

  function confirm() {
    if (!job) return;
    if (!reason.trim()) return setError('Vui lòng nhập lý do để doanh nghiệp chỉnh sửa.');
    moderate.mutate(
      { id: job.id, action: 'REJECT', reason: reason.trim(), contentHash: job.contentHash },
      {
        onSuccess: () => {
          toast(`Đã từ chối tin "${job.title}".`, 'success');
          close();
        },
        onError: (e) => toast(e.message, 'danger'),
      },
    );
  }

  return (
    <Dialog
      open={job !== null}
      onClose={close}
      title="Từ chối tin tuyển dụng"
      description={job ? `${job.title} · ${job.company.name}` : undefined}
      maxWidth="md"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={close} disabled={moderate.isPending}>
            Huỷ bỏ
          </Button>
          <Button variant="danger" size="sm" onClick={confirm} loading={moderate.isPending}>
            Từ chối tin
          </Button>
        </>
      }
    >
      <Field label="Lý do từ chối" id="reject-reason" required error={error} hint={`${reason.length}/${MAX_REASON}`}>
        <Textarea id="reject-reason" rows={4} maxLength={MAX_REASON} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
    </Dialog>
  );
}
