'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeft, CalendarDays, FileText, Mail } from 'lucide-react';
import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { statusLabel } from '@/components/feedback/status-badge';
import { useToast } from '@/components/feedback/toast';
import { ScBadge, ScMatchBadge } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScField, ScInput, ScTextarea } from '@/components/sc/field';
import { ConfirmDialog } from '@/components/ui/dialog';
import { cn } from '@/utils/cn';
import { formatDate, initialOf } from '@/utils/format';
import { applicationBadgeKind } from '@/utils/status-kind';
import { useApplicant, useApplicants, useChangeApplicantStatus } from '../api/applicants-api';
import { MAX_NOTE_LENGTH, type Applicant, type HrTargetStatus } from '../types';
import { ACTION_LABEL, ACTION_TOAST, canMove, interviewNote, type InterviewMode } from '../utils/transitions';
import { applicantHref } from './applicants-list';

/** "Chi tiết ứng viên" (UI Design Document v1.2, 2.1.18). The application is read from its job's list. */
export function ApplicantDetail({ jobId, applicationId }: { jobId: string | null; applicationId: string }) {
  const { applicant, ...query } = useApplicant(jobId ?? '', applicationId);
  const back = jobId ? `/employer/applicants?jobId=${jobId}` : '/employer/applicants';

  let body;
  if (!jobId) {
    body = <ErrorState title="Thiếu thông tin tin tuyển dụng" message="Hãy mở ứng viên từ danh sách ứng viên của một tin." />;
  } else if (query.isPending) {
    body = <LoadingSkeleton rows={3} className="[&>div]:h-40" />;
  } else if (query.isError) {
    body = <ErrorState message={query.error.message} onRetry={() => query.refetch()} />;
  } else if (!applicant) {
    body = <ErrorState title="Không tìm thấy ứng viên" message="Hồ sơ không tồn tại, đã bị rút hoặc không thuộc tin này." />;
  } else {
    body = (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-5">
          <ProfileHeader applicant={applicant} />
          <ScCard className="p-5 sm:p-6">
            <h2 className="text-base font-bold text-sc-ink">Thư giới thiệu</h2>
            {applicant.coverLetter ? (
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-sc-ink">{applicant.coverLetter}</p>
            ) : (
              <p className="mt-3 text-sm text-sc-muted">Ứng viên không gửi thư giới thiệu.</p>
            )}
            <div className="mt-5 flex items-start gap-2 rounded-[8px] bg-sc-surface/40 p-3 text-xs leading-relaxed text-sc-ink">
              <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sc-primary" strokeWidth={1.8} />
              Xem / tải CV, kinh nghiệm và chứng chỉ của ứng viên cần API cho nhà tuyển dụng (link CV tạm 5 phút) — chưa có ở Core.
            </div>
          </ScCard>
          <StatusActions applicant={applicant} />
        </div>
        <OtherApplicants jobId={jobId} currentId={applicant.id} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link href={back} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-sc-primary hover:underline">
        <ArrowLeft className="h-4 w-4" />
        Quay lại danh sách ứng viên
      </Link>
      <div className="mt-4">{body}</div>
    </div>
  );
}

function ProfileHeader({ applicant: a }: { applicant: Applicant }) {
  return (
    <ScCard className="p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-sc-primary text-2xl font-extrabold text-white">
          {initialOf(a.fullName)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-extrabold text-sc-ink">{a.fullName}</h1>
            <ScBadge kind={applicationBadgeKind(a.status)} icon={null}>
              {statusLabel('application', a.status)}
            </ScBadge>
            {a.matchScore != null && <ScMatchBadge score={a.matchScore} suffix="phù hợp" />}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-sc-muted">
            <span className="inline-flex items-center gap-1.5">
              <Mail className="h-4 w-4" strokeWidth={1.7} />
              {a.email}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-4 w-4" strokeWidth={1.7} />
              Nộp ngày {formatDate(a.appliedAt)}
            </span>
          </div>
          {a.matchScore != null && (
            <p className="mt-3 text-xs text-sc-muted">Điểm phù hợp là gợi ý của AI ({a.scoreLabel}), chỉ để tham khảo.</p>
          )}
        </div>
      </div>
    </ScCard>
  );
}

const TIME_SLOTS = ['09:00', '14:00', '15:30'];

function StatusActions({ applicant: a }: { applicant: Applicant }) {
  const toast = useToast();
  const change = useChangeApplicantStatus();
  const [confirm, setConfirm] = useState<'ACCEPTED' | 'REJECTED' | null>(null);
  const [note, setNote] = useState('');
  const final = a.status === 'ACCEPTED' || a.status === 'REJECTED' || a.status === 'WITHDRAWN';

  function move(toStatus: HrTargetStatus, withNote?: string, done?: () => void) {
    change.mutate(
      { id: a.id, toStatus, note: withNote?.trim() || undefined },
      {
        onSuccess: () => {
          toast(ACTION_TOAST[toStatus], 'success');
          setConfirm(null);
          setNote('');
          done?.();
        },
        onError: (e) => toast(e.message, 'danger'),
      },
    );
  }

  return (
    <>
      {canMove(a.status, 'INTERVIEW') && <InterviewForm pending={change.isPending} onSubmit={(n, done) => move('INTERVIEW', n, done)} />}

      <ScCard className="p-5 sm:p-6">
        <h2 className="text-base font-bold text-sc-ink">Cập nhật trạng thái</h2>
        {final ? (
          <p className="mt-2 text-sm text-sc-muted">Hồ sơ đã ở trạng thái cuối, không thể thay đổi thêm.</p>
        ) : (
          <>
            <ScField label="Ghi chú gửi ứng viên (không bắt buộc)" htmlFor="status-note" hint={`${note.length}/${MAX_NOTE_LENGTH}`} className="mt-4">
              <ScTextarea id="status-note" maxLength={MAX_NOTE_LENGTH} value={note} onChange={(e) => setNote(e.target.value)} />
            </ScField>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {canMove(a.status, 'UNDER_REVIEW') && (
                <ScButton variant="outline" disabled={change.isPending} onClick={() => move('UNDER_REVIEW', note)}>
                  {ACTION_LABEL.UNDER_REVIEW}
                </ScButton>
              )}
              {canMove(a.status, 'ACCEPTED') && (
                <ScButton disabled={change.isPending} onClick={() => setConfirm('ACCEPTED')}>
                  {ACTION_LABEL.ACCEPTED}
                </ScButton>
              )}
              {canMove(a.status, 'REJECTED') && (
                <ScButton variant="danger" disabled={change.isPending} onClick={() => setConfirm('REJECTED')}>
                  Từ chối ứng viên
                </ScButton>
              )}
            </div>
          </>
        )}
      </ScCard>

      <ConfirmDialog
        open={confirm !== null}
        title={confirm === 'ACCEPTED' ? 'Nhận ứng viên này?' : 'Từ chối ứng viên này?'}
        message={`${a.fullName} sẽ nhận được thông báo. Thao tác này không thể hoàn tác.`}
        confirmLabel={confirm === 'ACCEPTED' ? 'Nhận ứng viên' : 'Từ chối'}
        danger={confirm === 'REJECTED'}
        loading={change.isPending}
        onConfirm={() => confirm && move(confirm, note)}
        onCancel={() => setConfirm(null)}
      />
    </>
  );
}

function InterviewForm({ pending, onSubmit }: { pending: boolean; onSubmit: (note: string, done: () => void) => void }) {
  const [date, setDate] = useState('');
  const [time, setTime] = useState(TIME_SLOTS[1]);
  const [mode, setMode] = useState<InterviewMode>('ONSITE');
  const [place, setPlace] = useState('');
  const [extra, setExtra] = useState('');
  const [error, setError] = useState<string>();
  const today = new Date().toISOString().slice(0, 10);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!date) return setError('Vui lòng chọn ngày phỏng vấn.');
    if (date < today) return setError('Ngày phỏng vấn không được ở quá khứ.');
    if (!place.trim()) return setError(mode === 'ONLINE' ? 'Vui lòng nhập link phỏng vấn.' : 'Vui lòng nhập địa điểm.');
    const note = interviewNote({ date, time, mode, place, extra });
    if (note.length > MAX_NOTE_LENGTH) return setError(`Nội dung tối đa ${MAX_NOTE_LENGTH} ký tự.`);
    setError(undefined);
    onSubmit(note, () => {
      setDate('');
      setPlace('');
      setExtra('');
    });
  }

  return (
    <ScCard className="p-5 sm:p-6">
      <form onSubmit={submit} noValidate>
        <h2 className="text-base font-bold text-sc-ink">Đặt lịch phỏng vấn</h2>

        <ScField label="Ngày phỏng vấn" htmlFor="interview-date" className="mt-4 max-w-xs">
          <ScInput id="interview-date" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />
        </ScField>

        <div className="mt-4">
          <span className="mb-2 block text-[13px] font-semibold text-sc-ink">Khung giờ</span>
          <div className="flex flex-wrap items-center gap-2.5">
            {TIME_SLOTS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTime(t)}
                aria-pressed={time === t}
                className={cn(
                  'cursor-pointer rounded-[4px] border px-5 py-2 text-sm font-semibold transition-colors',
                  time === t
                    ? 'border-sc-primary bg-sc-primary text-white'
                    : 'border-sc-line bg-white text-sc-ink hover:border-sc-primary hover:text-sc-primary',
                )}
              >
                {t.replace(/^0/, '')}
              </button>
            ))}
            <label htmlFor="interview-time" className="text-xs text-sc-muted">
              hoặc
            </label>
            <ScInput id="interview-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} className="w-32 py-2" />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-6">
          {(
            [
              { key: 'ONSITE', label: 'Trực tiếp' },
              { key: 'ONLINE', label: 'Online' },
            ] as const
          ).map((m) => (
            <label key={m.key} className="inline-flex cursor-pointer items-center gap-2 text-sm text-sc-ink">
              <input type="radio" name="interview-mode" checked={mode === m.key} onChange={() => setMode(m.key)} className="h-4 w-4 accent-sc-primary" />
              {m.label}
            </label>
          ))}
        </div>

        <ScField label={mode === 'ONLINE' ? 'Link phỏng vấn' : 'Địa điểm'} htmlFor="interview-place" className="mt-4 max-w-md">
          <ScInput
            id="interview-place"
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            placeholder={mode === 'ONSITE' ? 'Ví dụ: Văn phòng Đà Nẵng, tầng 5' : 'Ví dụ: Google Meet / Zoom link'}
          />
        </ScField>
        <ScField label="Lưu ý cho ứng viên" htmlFor="interview-extra" className="mt-4">
          <ScTextarea id="interview-extra" value={extra} placeholder="Ví dụ: Mang theo CMND và bảng điểm." onChange={(e) => setExtra(e.target.value)} />
        </ScField>

        {error && (
          <p role="alert" className="mt-3 text-xs font-medium text-sc-danger-text">
            {error}
          </p>
        )}
        <div className="mt-6">
          <ScButton type="submit" disabled={pending}>
            {pending ? 'Đang gửi…' : 'Gửi lời mời phỏng vấn'}
          </ScButton>
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-sc-muted">
          Lời mời được gửi kèm thông báo đổi trạng thái. Lưu lịch riêng và đồng bộ Google Calendar sẽ có khi API phỏng vấn sẵn sàng.
        </p>
      </form>
    </ScCard>
  );
}

function OtherApplicants({ jobId, currentId }: { jobId: string; currentId: string }) {
  const query = useApplicants(jobId, { sort: 'matchScore' });
  const others = (query.data ?? []).filter((a) => a.id !== currentId).slice(0, 5);

  return (
    <aside className="lg:sticky lg:top-24 lg:self-start">
      <ScCard className="p-5">
        <h2 className="text-sm font-bold text-sc-ink">Ứng viên khác cho vị trí này</h2>
        {others.length === 0 ? (
          <p className="mt-3 text-xs text-sc-muted">Chưa có ứng viên khác.</p>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {others.map((o) => (
              <li key={o.id}>
                <Link
                  href={applicantHref(o)}
                  className="flex items-center justify-between gap-3 rounded-[8px] border border-sc-line px-3.5 py-3 transition-colors hover:border-sc-primary"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sc-surface text-xs font-extrabold text-sc-primary">
                      {initialOf(o.fullName)}
                    </span>
                    <span className="truncate text-[13px] font-semibold text-sc-ink">{o.fullName}</span>
                  </span>
                  {o.matchScore != null && (
                    <ScBadge kind="match" icon={null}>
                      {o.matchScore}%
                    </ScBadge>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </ScCard>
    </aside>
  );
}
