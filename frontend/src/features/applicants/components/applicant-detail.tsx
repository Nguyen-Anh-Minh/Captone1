'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeft, CalendarDays, Download, Mail, MapPin, Phone, Video } from 'lucide-react';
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
import {
  useApplicant,
  useApplicants,
  useApplicationInterviews,
  useCancelInterview,
  useChangeApplicantStatus,
  useScheduleInterview,
} from '../api/applicants-api';
import { ApplicantAnalysis, ApplicantHistory } from './applicant-analysis';
import { MAX_NOTE_LENGTH, type ApplicantDetail as Detail, type HrTargetStatus, type Interview, type InterviewMode } from '../types';
import { ACTION_LABEL, ACTION_TOAST, applicantHref, INTERVIEW_ACTIVE, INTERVIEW_STATUS_LABEL } from '../utils/transitions';

/** "Chi tiết ứng viên" (UI Design Document v1.2, 2.1.18) on GET /companies/me/applications/:id + interviews (BE-2). */
export function ApplicantDetail({ jobId, applicationId }: { jobId: string | null; applicationId: string }) {
  const query = useApplicant(applicationId);
  const back = jobId ? `/employer/applicants?jobId=${jobId}` : '/employer/applicants';

  let body;
  if (query.isPending) {
    body = <LoadingSkeleton rows={3} className="[&>div]:h-40" />;
  } else if (query.isError) {
    body = <ErrorState title="Không tải được hồ sơ ứng viên" message={query.error.message} onRetry={() => query.refetch()} />;
  } else {
    const a = query.data;
    body = (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <ProfileHeader applicant={a} />
          <CandidateProfile applicant={a} />
          <ApplicantAnalysis applicant={a} />
          <ScCard className="p-5 sm:p-6">
            <h2 className="text-[18px] font-bold text-sc-primary">Thư giới thiệu</h2>
            {a.coverLetter ? (
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-sc-ink">{a.coverLetter}</p>
            ) : (
              <p className="mt-3 text-sm text-sc-muted">Ứng viên không gửi thư giới thiệu.</p>
            )}
          </ScCard>
          <Interviews applicant={a} />
          <StatusActions applicant={a} />
          <ApplicantHistory applicant={a} />
        </div>
        <OtherApplicants jobId={jobId ?? a.jobId} currentId={a.id} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-24 pt-8 sm:px-6">
      <Link href={back} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-sc-primary hover:underline">
        <ArrowLeft className="h-4 w-4" />
        Quay lại danh sách ứng viên
      </Link>
      <div className="mt-4">{body}</div>
    </div>
  );
}

function ProfileHeader({ applicant: a }: { applicant: Detail }) {
  const name = a.candidate.fullName ?? 'Ứng viên';
  return (
    <ScCard className="p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-sc-primary text-2xl font-extrabold text-white">
          {initialOf(name)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[22px] font-bold text-sc-primary">{name}</h1>
            <ScBadge kind={applicationBadgeKind(a.status)} icon={null}>
              {statusLabel('application', a.status)}
            </ScBadge>
            {a.matchScore != null && <ScMatchBadge score={a.matchScore} suffix="phù hợp" />}
          </div>
          <p className="mt-1 text-sm text-sc-muted">Ứng tuyển: {a.job.title}</p>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-sc-muted">
            {a.candidate.email && (
              <span className="inline-flex items-center gap-1.5">
                <Mail className="h-4 w-4" strokeWidth={1.7} />
                {a.candidate.email}
              </span>
            )}
            {a.candidate.phone && (
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-4 w-4" strokeWidth={1.7} />
                {a.candidate.phone}
              </span>
            )}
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

function CandidateProfile({ applicant: a }: { applicant: Detail }) {
  return (
    <ScCard className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[18px] font-bold text-sc-primary">Hồ sơ & CV</h2>
        {a.cv && (
          <a
            href={a.cv.downloadUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-sc-primary hover:underline"
          >
            <Download className="h-4 w-4" /> Tải CV ({a.cv.name} · bản {a.cv.versionNo})
          </a>
        )}
      </div>
      {a.cv && <p className="mt-1 text-[11px] text-sc-muted">Link tải chỉ có hiệu lực 5 phút — tải lại trang nếu hết hạn.</p>}
      {!a.profile ? (
        <p className="mt-3 text-sm text-sc-muted">Ứng viên chưa điền hồ sơ năng lực.</p>
      ) : (
        <div className="mt-3 space-y-3 text-sm text-sc-ink">
          {a.profile.headline && <p className="font-semibold">{a.profile.headline}</p>}
          <p className="text-xs text-sc-muted">
            {[a.profile.field, a.profile.location].filter(Boolean).join(' · ') || 'Chưa có ngành / địa điểm'}
          </p>
          {a.profile.summary && <p className="whitespace-pre-line leading-relaxed">{a.profile.summary}</p>}
          {a.profile.skills.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {a.profile.skills.map((s) => (
                <ScBadge key={s.id} kind="match" icon={null}>
                  {s.name}{s.proficiency != null ? ` · mức ${s.proficiency}` : ''}
                </ScBadge>
              ))}
            </div>
          )}
        </div>
      )}
    </ScCard>
  );
}

function Interviews({ applicant: a }: { applicant: Detail }) {
  const toast = useToast();
  const interviews = useApplicationInterviews(a.id);
  const cancel = useCancelInterview();
  const [cancelling, setCancelling] = useState<Interview | null>(null);
  const list = interviews.data ?? [];
  const hasActive = list.some((i) => INTERVIEW_ACTIVE(i.status));
  const canSchedule = !hasActive && (a.status === 'INTERVIEW' || a.allowedTransitions.includes('INTERVIEW'));

  return (
    <>
      {list.length > 0 && (
        <ScCard className="p-5 sm:p-6">
          <h2 className="text-[18px] font-bold text-sc-primary">Lịch phỏng vấn</h2>
          <ul className="mt-3 space-y-2.5">
            {list.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-sc-line px-3.5 py-3 text-[13px]">
                <span className="flex flex-wrap items-center gap-2 text-sc-ink">
                  {i.mode === 'ONLINE' ? <Video className="h-4 w-4 text-sc-primary" /> : <MapPin className="h-4 w-4 text-sc-primary" />}
                  {new Date(i.scheduledAt).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })} · {i.durationMin} phút
                  {i.locationOrLink && <span className="text-sc-muted">· {i.locationOrLink}</span>}
                  <ScBadge kind={INTERVIEW_ACTIVE(i.status) ? 'match' : 'neutral'} icon={null}>
                    {INTERVIEW_STATUS_LABEL[i.status]}
                  </ScBadge>
                </span>
                {INTERVIEW_ACTIVE(i.status) && (
                  <button type="button" onClick={() => setCancelling(i)} className="text-xs font-semibold text-sc-danger-text hover:underline">
                    Huỷ lịch
                  </button>
                )}
              </li>
            ))}
          </ul>
        </ScCard>
      )}
      {canSchedule && <InterviewForm applicationId={a.id} />}
      <ConfirmDialog
        open={cancelling !== null}
        title="Huỷ lịch phỏng vấn?"
        message="Ứng viên sẽ nhận được thông báo huỷ lịch."
        confirmLabel="Huỷ lịch"
        danger
        loading={cancel.isPending}
        onConfirm={() =>
          cancelling &&
          cancel.mutate(
            { id: cancelling.id },
            {
              onSuccess: () => {
                toast('Đã huỷ lịch phỏng vấn.', 'success');
                setCancelling(null);
              },
              onError: (e) => toast(e.message, 'danger'),
            },
          )
        }
        onCancel={() => setCancelling(null)}
      />
    </>
  );
}

function StatusActions({ applicant: a }: { applicant: Detail }) {
  const toast = useToast();
  const change = useChangeApplicantStatus();
  const [confirm, setConfirm] = useState<'ACCEPTED' | 'REJECTED' | null>(null);
  const [note, setNote] = useState('');
  const can = (to: HrTargetStatus) => a.allowedTransitions.includes(to);
  const name = a.candidate.fullName ?? 'Ứng viên';

  function move(toStatus: HrTargetStatus, withNote?: string) {
    change.mutate(
      { id: a.id, toStatus, note: withNote?.trim() || undefined },
      {
        onSuccess: () => {
          toast(ACTION_TOAST[toStatus], 'success');
          setConfirm(null);
          setNote('');
        },
        onError: (e) => toast(e.message, 'danger'),
      },
    );
  }

  return (
    <>
      <ScCard className="p-5 sm:p-6">
        <h2 className="text-[18px] font-bold text-sc-primary">Cập nhật trạng thái</h2>
        {a.allowedTransitions.length === 0 ? (
          <p className="mt-2 text-sm text-sc-muted">Hồ sơ đã ở trạng thái cuối, không thể thay đổi thêm.</p>
        ) : (
          <>
            <ScField label="Ghi chú gửi ứng viên (không bắt buộc)" htmlFor="status-note" hint={`${note.length}/${MAX_NOTE_LENGTH}`} className="mt-4">
              <ScTextarea id="status-note" maxLength={MAX_NOTE_LENGTH} value={note} onChange={(e) => setNote(e.target.value)} />
            </ScField>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {can('UNDER_REVIEW') && (
                <ScButton variant="outline" disabled={change.isPending} onClick={() => move('UNDER_REVIEW', note)}>
                  {ACTION_LABEL.UNDER_REVIEW}
                </ScButton>
              )}
              {can('ACCEPTED') && (
                <ScButton disabled={change.isPending} onClick={() => setConfirm('ACCEPTED')}>
                  {ACTION_LABEL.ACCEPTED}
                </ScButton>
              )}
              {can('REJECTED') && (
                <ScButton variant="danger" disabled={change.isPending} onClick={() => setConfirm('REJECTED')}>
                  Từ chối ứng viên
                </ScButton>
              )}
            </div>
            {can('INTERVIEW') && <p className="mt-3 text-xs text-sc-muted">Mời phỏng vấn bằng form "Đặt lịch phỏng vấn" ở trên.</p>}
          </>
        )}
      </ScCard>

      <ConfirmDialog
        open={confirm !== null}
        title={confirm === 'ACCEPTED' ? 'Nhận ứng viên này?' : 'Từ chối ứng viên này?'}
        message={`${name} sẽ nhận được thông báo. Lịch phỏng vấn chưa diễn ra sẽ bị huỷ. Thao tác này không thể hoàn tác.`}
        confirmLabel={confirm === 'ACCEPTED' ? 'Nhận ứng viên' : 'Từ chối'}
        danger={confirm === 'REJECTED'}
        loading={change.isPending}
        onConfirm={() => confirm && move(confirm, note)}
        onCancel={() => setConfirm(null)}
      />
    </>
  );
}

const TIME_SLOTS = ['09:00', '14:00', '15:30'];
const MAX_INTERVIEW_NOTE = 1000;

function InterviewForm({ applicationId }: { applicationId: string }) {
  const toast = useToast();
  const schedule = useScheduleInterview();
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
    if (!place.trim()) return setError(mode === 'ONLINE' ? 'Vui lòng nhập link phỏng vấn.' : 'Vui lòng nhập địa điểm.');
    const at = new Date(`${date}T${time}`); // giờ địa phương của trình duyệt → ISO (UTC) cho Core
    if (Number.isNaN(at.getTime()) || at.getTime() <= Date.now()) return setError('Thời điểm phỏng vấn phải ở tương lai.');
    if (extra.length > MAX_INTERVIEW_NOTE) return setError(`Lưu ý tối đa ${MAX_INTERVIEW_NOTE} ký tự.`);
    setError(undefined);
    schedule.mutate(
      { applicationId, scheduledAt: at.toISOString(), mode, locationOrLink: place.trim(), note: extra.trim() || undefined },
      {
        onSuccess: () => {
          toast(ACTION_TOAST.INTERVIEW, 'success');
          setDate('');
          setPlace('');
          setExtra('');
        },
        onError: (err) => setError(err.message),
      },
    );
  }

  return (
    <ScCard className="p-5 sm:p-6">
      <form onSubmit={submit} noValidate>
        <h2 className="text-[18px] font-bold text-sc-primary">Đặt lịch phỏng vấn</h2>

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
          <ScButton type="submit" disabled={schedule.isPending}>
            {schedule.isPending ? 'Đang gửi…' : 'Gửi lời mời phỏng vấn'}
          </ScButton>
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-sc-muted">
          Ứng viên nhận thông báo và thấy lịch ở mục "Đơn ứng tuyển". Thời lượng mặc định 30 phút. Đồng bộ Google Calendar: chưa có (HR-09.2).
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
        <h2 className="text-[15px] font-bold text-sc-ink">Ứng viên khác cho vị trí này</h2>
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
