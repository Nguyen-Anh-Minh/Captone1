'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarDays, FileText, Mail } from 'lucide-react';
import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { StatusBadge } from '@/components/feedback/status-badge';
import { useToast } from '@/components/feedback/toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Field, Input, Textarea } from '@/components/ui/field';
import { cn } from '@/utils/cn';
import { formatDate, initialOf } from '@/utils/format';
import { matchTone } from '@/utils/match';
import { useApplicant, useApplicants, useChangeApplicantStatus } from '../api/applicants-api';
import { MAX_NOTE_LENGTH, type Applicant, type HrTargetStatus } from '../types';
import { ACTION_LABEL, ACTION_TOAST, canMove, interviewNote, type InterviewMode } from '../utils/transitions';

/** "Chi tiết ứng viên" (Figma frame "Chi tiết ứng viên"). */
export function ApplicantDetail({ jobId, applicationId }: { jobId: string; applicationId: string }) {
  const { applicant, ...query } = useApplicant(jobId, applicationId);

  if (query.isPending) return <LoadingSkeleton rows={3} className="[&>div]:h-40" />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => query.refetch()} />;
  if (!applicant) {
    return <ErrorState title="Không tìm thấy ứng viên" message="Hồ sơ không tồn tại, đã bị rút hoặc không thuộc tin này." />;
  }

  return (
    <div className="grid grid-cols-[1fr_360px] gap-6">
      <div className="space-y-5">
        <ProfileHeader applicant={applicant} />
        <section className="rounded-card border border-border bg-surface p-6 shadow-subtle">
          <h2 className="text-lg font-semibold text-navy-800">Thư giới thiệu</h2>
          {applicant.coverLetter ? (
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">{applicant.coverLetter}</p>
          ) : (
            <p className="mt-3 text-sm text-muted">Ứng viên không gửi thư giới thiệu.</p>
          )}
          <div className="mt-5 flex items-start gap-2 rounded-control border border-dashed border-border bg-slate-50 px-4 py-3 text-xs text-muted">
            <FileText className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
            Xem / tải CV, kinh nghiệm và chứng chỉ của ứng viên cần API cho nhà tuyển dụng (link CV tạm 5 phút) — chưa có ở
            Core, đã ghi nhận cho BE-1/BE-2.
          </div>
        </section>
        <OtherApplicants jobId={jobId} currentId={applicant.id} />
      </div>
      <StatusPanel applicant={applicant} />
    </div>
  );
}

function ProfileHeader({ applicant: a }: { applicant: Applicant }) {
  return (
    <section className="rounded-card border border-border bg-surface p-6 shadow-subtle">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-navy-800 text-lg font-bold text-white">
            {initialOf(a.fullName)}
          </span>
          <div>
            <h2 className="text-xl font-bold text-navy-800">{a.fullName}</h2>
            <p className="mt-1 flex items-center gap-4 text-xs text-muted">
              <span className="inline-flex items-center gap-1">
                <Mail className="h-3.5 w-3.5" strokeWidth={1.5} />
                {a.email}
              </span>
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.5} />
                Nộp ngày {formatDate(a.appliedAt)}
              </span>
            </p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <StatusBadge kind="application" status={a.status} />
          {a.matchScore != null ? (
            <Badge tone={matchTone(a.matchScore)}>{a.matchScore}% phù hợp</Badge>
          ) : (
            <span className="text-xs text-muted">Chưa có % phù hợp</span>
          )}
        </div>
      </div>
      {a.matchScore != null && (
        <p className="mt-4 text-xs text-muted">Điểm phù hợp là gợi ý của AI ({a.scoreLabel}), chỉ để tham khảo.</p>
      )}
    </section>
  );
}

const TIME_SLOTS = ['09:00', '14:00', '15:30'];

function StatusPanel({ applicant: a }: { applicant: Applicant }) {
  const toast = useToast();
  const change = useChangeApplicantStatus();
  const [confirm, setConfirm] = useState<Exclude<HrTargetStatus, 'INTERVIEW'> | null>(null);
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
    <aside className="space-y-5">
      {canMove(a.status, 'INTERVIEW') && <InterviewForm pending={change.isPending} onSubmit={(n, done) => move('INTERVIEW', n, done)} />}

      <section className="space-y-3 rounded-card border border-border bg-surface p-5 shadow-subtle">
        <h2 className="text-base font-semibold text-navy-800">Cập nhật trạng thái</h2>
        {final ? (
          <p className="text-sm text-muted">Hồ sơ đã ở trạng thái cuối, không thể thay đổi thêm.</p>
        ) : (
          <>
            <Field label="Ghi chú gửi ứng viên (không bắt buộc)" id="status-note" hint={`${note.length}/${MAX_NOTE_LENGTH}`}>
              <Textarea id="status-note" rows={3} maxLength={MAX_NOTE_LENGTH} value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
            <div className="flex flex-col gap-2">
              {canMove(a.status, 'UNDER_REVIEW') && (
                <Button variant="secondary" disabled={change.isPending} onClick={() => move('UNDER_REVIEW', note)}>
                  {ACTION_LABEL.UNDER_REVIEW}
                </Button>
              )}
              {canMove(a.status, 'ACCEPTED') && (
                <Button disabled={change.isPending} onClick={() => setConfirm('ACCEPTED')}>
                  {ACTION_LABEL.ACCEPTED}
                </Button>
              )}
              {canMove(a.status, 'REJECTED') && (
                <Button
                  variant="outline"
                  className="border-danger text-danger hover:bg-rose-50"
                  disabled={change.isPending}
                  onClick={() => setConfirm('REJECTED')}
                >
                  Từ chối ứng viên
                </Button>
              )}
            </div>
          </>
        )}
      </section>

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
    </aside>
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
    <form onSubmit={submit} noValidate className="space-y-4 rounded-card border border-border bg-surface p-5 shadow-subtle">
      <h2 className="text-base font-semibold text-navy-800">Đặt lịch phỏng vấn</h2>
      <Field label="Ngày phỏng vấn" id="interview-date" required>
        <Input id="interview-date" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-main">Giờ</legend>
        <div className="flex gap-2">
          {TIME_SLOTS.map((slot) => (
            <button
              key={slot}
              type="button"
              aria-pressed={time === slot}
              onClick={() => setTime(slot)}
              className={cn(
                'flex-1 rounded-control border py-1.5 text-sm transition-colors cursor-pointer',
                time === slot ? 'border-navy-800 bg-navy-800 font-semibold text-white' : 'border-primary/30 text-navy-800 hover:bg-primary-light',
              )}
            >
              {slot.replace(/^0/, '')}
            </button>
          ))}
        </div>
        <div className="mt-2 flex items-center gap-2">
          <label htmlFor="interview-time" className="text-xs text-muted">
            Hoặc giờ khác
          </label>
          <Input id="interview-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} className="w-32 py-1.5" />
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-main">Hình thức</legend>
        <div className="flex gap-2">
          {(['ONLINE', 'ONSITE'] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              className={cn(
                'rounded-full border px-4 py-1 text-sm transition-colors cursor-pointer',
                mode === m ? 'border-primary/40 bg-primary-light font-semibold text-navy-800' : 'border-border text-muted',
              )}
            >
              {m === 'ONLINE' ? 'Online' : 'Trực tiếp'}
            </button>
          ))}
        </div>
      </fieldset>
      <Field label={mode === 'ONLINE' ? 'Link phỏng vấn' : 'Địa điểm'} id="interview-place" required>
        <Input
          id="interview-place"
          value={place}
          placeholder={mode === 'ONLINE' ? 'https://meet.google.com/…' : 'VD: Tầng 3, toà nhà ABC, Đà Nẵng'}
          onChange={(e) => setPlace(e.target.value)}
        />
      </Field>
      <Field label="Lưu ý cho ứng viên" id="interview-extra">
        <Textarea id="interview-extra" rows={2} value={extra} placeholder="VD: Mang theo CMND và bảng điểm." onChange={(e) => setExtra(e.target.value)} />
      </Field>
      {error && (
        <p role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
      <Button type="submit" className="w-full" loading={pending}>
        Gửi lời mời phỏng vấn
      </Button>
      <p className="text-[11px] leading-relaxed text-muted">
        Lời mời được gửi kèm thông báo đổi trạng thái. Lưu lịch riêng & đồng bộ Google Calendar sẽ có khi API phỏng vấn sẵn sàng.
      </p>
    </form>
  );
}

function OtherApplicants({ jobId, currentId }: { jobId: string; currentId: string }) {
  const router = useRouter();
  const query = useApplicants(jobId, { sort: 'matchScore' });
  const others = (query.data ?? []).filter((a) => a.id !== currentId).slice(0, 5);
  if (others.length === 0) return null;

  return (
    <section className="rounded-card border border-border bg-surface p-6 shadow-subtle">
      <h2 className="text-lg font-semibold text-navy-800">Ứng viên khác cho vị trí này</h2>
      <ul className="mt-3 divide-y divide-border">
        {others.map((o) => (
          <li key={o.id}>
            <button
              type="button"
              onClick={() => router.push(`/employer/jobs/${jobId}/applicants/${o.id}`)}
              className="flex w-full items-center justify-between py-2.5 text-left cursor-pointer hover:bg-slate-50"
            >
              <span className="font-medium text-navy-800">{o.fullName}</span>
              <span className="flex items-center gap-2">
                {o.matchScore != null && <Badge tone={matchTone(o.matchScore)}>{o.matchScore}%</Badge>}
                <StatusBadge kind="application" status={o.status} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
