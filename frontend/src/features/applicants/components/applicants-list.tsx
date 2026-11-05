'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronRight, Users } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { StatusBadge } from '@/components/feedback/status-badge';
import { useToast } from '@/components/feedback/toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Select } from '@/components/ui/field';
import { formatDate, initialOf } from '@/utils/format';
import { matchTone } from '@/utils/match';
import { useApplicants, useChangeApplicantStatus } from '../api/applicants-api';
import type { Applicant, ApplicantSort, ApplicationStatus, HrTargetStatus } from '../types';
import { ACTION_LABEL, ACTION_TOAST, canMove } from '../utils/transitions';

const STATUS_FILTERS: { value: '' | ApplicationStatus; label: string }[] = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'SUBMITTED', label: 'Đã nộp' },
  { value: 'UNDER_REVIEW', label: 'Đang xem xét' },
  { value: 'INTERVIEW', label: 'Phỏng vấn' },
  { value: 'ACCEPTED', label: 'Trúng tuyển' },
  { value: 'REJECTED', label: 'Không phù hợp' },
];

/** "Các ứng viên đã tìm được" (Figma frame 11): applicants of one job, best match first by default. */
export function ApplicantsList({ jobId }: { jobId: string }) {
  const [sort, setSort] = useState<ApplicantSort>('matchScore');
  const [status, setStatus] = useState<'' | ApplicationStatus>('');
  const query = useApplicants(jobId, { sort, status: status || undefined });

  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <p className="text-sm text-muted">
          % phù hợp do AI gợi ý để tham khảo, không tự động loại ứng viên.
        </p>
        <div className="flex gap-2">
          <label className="sr-only" htmlFor="applicant-status">
            Lọc theo trạng thái
          </label>
          <Select
            id="applicant-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as '' | ApplicationStatus)}
            className="w-48"
          >
            {STATUS_FILTERS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </Select>
          <label className="sr-only" htmlFor="applicant-sort">
            Sắp xếp
          </label>
          <Select id="applicant-sort" value={sort} onChange={(e) => setSort(e.target.value as ApplicantSort)} className="w-48">
            <option value="matchScore">% phù hợp cao nhất</option>
            <option value="appliedAt">Nộp gần nhất</option>
          </Select>
        </div>
      </div>

      {query.isPending ? (
        <LoadingSkeleton rows={4} />
      ) : query.isError ? (
        <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
      ) : query.data.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" strokeWidth={1.5} />}
          title={status ? 'Không có ứng viên ở trạng thái này' : 'Chưa có ứng viên nào'}
          description={status ? 'Chọn trạng thái khác để xem.' : 'Ứng viên nộp hồ sơ vào tin này sẽ xuất hiện tại đây.'}
        />
      ) : (
        <ul className="space-y-3">
          {query.data.map((a) => (
            <ApplicantRow key={a.id} applicant={a} />
          ))}
        </ul>
      )}
    </section>
  );
}

function ApplicantRow({ applicant: a }: { applicant: Applicant }) {
  const router = useRouter();
  const toast = useToast();
  const change = useChangeApplicantStatus();
  const [confirmReject, setConfirmReject] = useState(false);
  const detailHref = `/employer/jobs/${a.jobId}/applicants/${a.id}`;

  // Accepting is done from the detail page (with confirmation); interviews need a date, also set there.
  function move(toStatus: HrTargetStatus, done?: () => void) {
    change.mutate(
      { id: a.id, toStatus },
      {
        onSuccess: () => {
          toast(ACTION_TOAST[toStatus], 'success');
          done?.();
        },
        onError: (e) => toast(e.message, 'danger'),
      },
    );
  }

  return (
    <li className="flex items-center gap-4 rounded-card border border-border bg-surface px-5 py-4 shadow-subtle transition-colors hover:border-primary/40">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-navy-800 text-sm font-bold text-white">
        {initialOf(a.fullName)}
      </span>
      <button type="button" onClick={() => router.push(detailHref)} className="min-w-0 flex-1 text-left cursor-pointer">
        <p className="truncate font-semibold text-navy-800 hover:underline">{a.fullName}</p>
        <p className="truncate text-xs text-muted">
          {a.email} · Nộp ngày {formatDate(a.appliedAt)}
        </p>
      </button>
      <div className="w-28 text-center">
        {a.matchScore != null ? (
          <Badge tone={matchTone(a.matchScore)}>{a.matchScore}%</Badge>
        ) : (
          <span className="text-xs text-muted">Chưa có điểm</span>
        )}
      </div>
      <div className="w-32 text-center">
        <StatusBadge kind="application" status={a.status} />
      </div>
      <div className="flex w-[290px] justify-end gap-1.5 whitespace-nowrap">
        {canMove(a.status, 'UNDER_REVIEW') && (
          <Button size="sm" variant="secondary" disabled={change.isPending} onClick={() => move('UNDER_REVIEW')}>
            {ACTION_LABEL.UNDER_REVIEW}
          </Button>
        )}
        {canMove(a.status, 'INTERVIEW') && (
          <Button size="sm" variant="outline" onClick={() => router.push(detailHref)}>
            {ACTION_LABEL.INTERVIEW}
          </Button>
        )}
        {canMove(a.status, 'REJECTED') && (
          <Button
            size="sm"
            variant="ghost"
            className="text-danger hover:text-danger"
            disabled={change.isPending}
            onClick={() => setConfirmReject(true)}
          >
            {ACTION_LABEL.REJECTED}
          </Button>
        )}
        <Button size="sm" variant="ghost" aria-label={`Xem chi tiết ${a.fullName}`} onClick={() => router.push(detailHref)}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
      <ConfirmDialog
        open={confirmReject}
        title="Từ chối ứng viên này?"
        message={`${a.fullName} sẽ nhận được thông báo. Thao tác này không thể hoàn tác.`}
        confirmLabel="Từ chối"
        danger
        loading={change.isPending}
        onConfirm={() => move('REJECTED', () => setConfirmReject(false))}
        onCancel={() => setConfirmReject(false)}
      />
    </li>
  );
}
