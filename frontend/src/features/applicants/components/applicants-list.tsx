'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { statusLabel } from '@/components/feedback/status-badge';
import { useToast } from '@/components/feedback/toast';
import { ScBadge, ScMatchBadge } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScSelect } from '@/components/sc/field';
import { ConfirmDialog } from '@/components/ui/dialog';
import { formatDate, initialOf } from '@/utils/format';
import { applicationBadgeKind } from '@/utils/status-kind';
import { useApplicants, useChangeApplicantStatus } from '../api/applicants-api';
import type { Applicant, ApplicantSort, ApplicationStatus } from '../types';
import { ACTION_LABEL, ACTION_TOAST } from '../utils/transitions';

const STATUS_FILTERS: { value: '' | ApplicationStatus; label: string }[] = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'SUBMITTED', label: 'Đã nộp' },
  { value: 'UNDER_REVIEW', label: 'Đang xem xét' },
  { value: 'INTERVIEW', label: 'Phỏng vấn' },
  { value: 'ACCEPTED', label: 'Trúng tuyển' },
  { value: 'REJECTED', label: 'Không phù hợp' },
];

export const applicantHref = (a: Pick<Applicant, 'id' | 'jobId'>) => `/employer/applicants/${a.id}?jobId=${a.jobId}`;

/** "Các ứng viên đã tìm được" (UI Design Document v1.2, 2.1.16) for one job, best match first by default. */
export function ApplicantsList({ jobId }: { jobId: string | null }) {
  const [sort, setSort] = useState<ApplicantSort>('matchScore');
  const [status, setStatus] = useState<'' | ApplicationStatus>('');
  const query = useApplicants(jobId ?? '', { sort, status: status || undefined });

  if (!jobId) return null;

  return (
    <section className="mt-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-sc-muted">% phù hợp do AI gợi ý để tham khảo, không tự động loại ứng viên.</p>
        <div className="flex gap-2">
          <label className="sr-only" htmlFor="applicant-status">
            Lọc theo trạng thái
          </label>
          <ScSelect id="applicant-status" value={status} onChange={(e) => setStatus(e.target.value as '' | ApplicationStatus)} className="w-44 py-2 text-xs">
            {STATUS_FILTERS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </ScSelect>
          <label className="sr-only" htmlFor="applicant-sort">
            Sắp xếp
          </label>
          <ScSelect id="applicant-sort" value={sort} onChange={(e) => setSort(e.target.value as ApplicantSort)} className="w-44 py-2 text-xs">
            <option value="matchScore">% phù hợp cao nhất</option>
            <option value="appliedAt">Nộp gần nhất</option>
          </ScSelect>
        </div>
      </div>

      {query.isPending ? (
        <LoadingSkeleton rows={4} className="mt-4" />
      ) : query.isError ? (
        <ErrorState className="mt-4" message={query.error.message} onRetry={() => query.refetch()} />
      ) : query.data.length === 0 ? (
        <ScCard className="mt-4 p-8 text-center">
          <p className="text-[15px] font-bold text-sc-ink">{status ? 'Không có ứng viên ở trạng thái này' : 'Chưa có ứng viên nào'}</p>
          <p className="mt-1 text-xs text-sc-muted">
            {status ? 'Chọn trạng thái khác để xem.' : 'Ứng viên nộp hồ sơ vào tin này sẽ xuất hiện tại đây.'}
          </p>
        </ScCard>
      ) : (
        <ul className="mt-4 space-y-3.5">
          {query.data.map((a) => (
            <ApplicantRow key={a.id} applicant={a} />
          ))}
        </ul>
      )}
    </section>
  );
}

function ApplicantRow({ applicant: a }: { applicant: Applicant }) {
  const toast = useToast();
  const change = useChangeApplicantStatus();
  const [confirmReject, setConfirmReject] = useState(false);
  const href = applicantHref(a);

  function review() {
    change.mutate(
      { id: a.id, toStatus: 'UNDER_REVIEW' },
      { onSuccess: () => toast(ACTION_TOAST.UNDER_REVIEW, 'success'), onError: (e) => toast(e.message, 'danger') },
    );
  }

  function reject() {
    change.mutate(
      { id: a.id, toStatus: 'REJECTED' },
      {
        onSuccess: () => {
          toast(ACTION_TOAST.REJECTED, 'success');
          setConfirmReject(false);
        },
        onError: (e) => toast(e.message, 'danger'),
      },
    );
  }

  return (
    <li>
      <div className="rounded-xl border border-sc-input-line/30 bg-white p-4 transition-colors hover:border-sc-input-line/70 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
          <Link href={href} className="flex min-w-0 flex-1 items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sc-primary text-[15px] font-bold text-white">
              {initialOf(a.fullName)}
            </span>
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-[16px] font-bold text-sc-title hover:underline">{a.fullName}</span>
                {a.matchScore != null ? (
                  <ScMatchBadge score={a.matchScore} suffix="phù hợp" />
                ) : (
                  <ScBadge kind="neutral" icon={null}>Chưa có điểm</ScBadge>
                )}
                <ScBadge kind={applicationBadgeKind(a.status)} icon={null}>
                  {statusLabel('application', a.status)}
                </ScBadge>
              </span>
              <span className="mt-0.5 block truncate text-xs text-sc-muted">
                {a.email} · Nộp ngày {formatDate(a.appliedAt)}
              </span>
            </span>
          </Link>

          <span className="flex shrink-0 items-center gap-2.5">
            {a.allowedTransitions.includes('UNDER_REVIEW') && (
              <ScButton variant="outline" className="h-8 rounded-full px-4 text-[13px]" disabled={change.isPending} onClick={review}>
                {ACTION_LABEL.UNDER_REVIEW}
              </ScButton>
            )}
            {/* Interviews need a date and place: they are scheduled on the detail page. */}
            {a.allowedTransitions.includes('INTERVIEW') && (
              <ScButton variant="outline" className="h-8 rounded-full px-4 text-[13px]" href={href}>
                {ACTION_LABEL.INTERVIEW}
              </ScButton>
            )}
            {a.allowedTransitions.includes('REJECTED') && (
              <ScButton variant="danger" className="h-8 rounded-full px-4 text-[13px]" disabled={change.isPending} onClick={() => setConfirmReject(true)}>
                {ACTION_LABEL.REJECTED}
              </ScButton>
            )}
            <Link
              href={href}
              aria-label={`Xem chi tiết ${a.fullName}`}
              className="rounded-full border border-sc-line p-1.5 text-sc-muted transition-colors hover:border-sc-primary hover:text-sc-primary"
            >
              <ChevronRight className="h-4 w-4" />
            </Link>
          </span>
        </div>
      </div>
      <ConfirmDialog
        open={confirmReject}
        title="Từ chối ứng viên này?"
        message={`${a.fullName} sẽ nhận được thông báo. Thao tác này không thể hoàn tác.`}
        confirmLabel="Từ chối"
        danger
        loading={change.isPending}
        onConfirm={reject}
        onCancel={() => setConfirmReject(false)}
      />
    </li>
  );
}
