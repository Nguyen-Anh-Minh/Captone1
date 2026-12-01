'use client';

import Link from 'next/link';
import { AlertTriangle, ArrowRight, Check, FileSearch, Loader2, Sparkles, Target, UserRoundCheck } from 'lucide-react';
import { SkeletonItem } from '@/components/feedback/states';
import { ScCard } from '@/components/sc/card';
import { useCvExtractedSkills, useMyCvs } from '../api/cvs-api';

/**
 * "Kết quả phân tích CV": what happened to the latest CV (steps), the skills found in it and where to go next.
 * Real data only (GET /cvs, GET …/extracted-skills); hidden until a CV exists.
 */
export function CvInsights() {
  const cvs = useMyCvs();
  const cv = cvs.data?.[0];
  const versions = [...(cv?.versions ?? [])].sort((a, b) => b.versionNo - a.versionNo);
  const latest = versions[0];
  const parsed = versions.find((v) => v.parseStatus === 'PARSED');
  const skills = useCvExtractedSkills(cv?.id ?? '', parsed?.id ?? '', Boolean(parsed));
  if (!cv || !latest) return null;

  const list = skills.data?.skills ?? [];
  const sure = list.filter((s) => (s.confidence ?? 1) >= 0.8).length;
  // State of each step from the backend only: no fake percentage; "running" = an indeterminate spinner.
  const reading = latest.parseStatus === 'UPLOADED' || latest.parseStatus === 'PARSING';
  const failed = latest.parseStatus === 'FAILED';
  type StepState = 'done' | 'running' | 'failed' | 'todo';
  const steps: { label: string; state: StepState; icon: typeof FileSearch }[] = [
    { label: 'Tải lên', state: 'done', icon: FileSearch },
    { label: 'Phân tích', state: latest.parseStatus === 'PARSED' ? 'done' : reading ? 'running' : failed ? 'failed' : 'todo', icon: Sparkles },
    { label: 'Đồng bộ hồ sơ', state: Boolean(parsed) && list.length > 0 ? 'done' : 'todo', icon: UserRoundCheck },
    { label: 'Gợi ý việc', state: parsed ? 'done' : 'todo', icon: Target },
  ];

  return (
    <ScCard className="mt-6 animate-fade-up p-6">
      <h2 className="text-[18px] font-bold text-sc-primary">Kết quả phân tích CV</h2>
      <ol className="relative mt-4 grid grid-cols-4 gap-2" aria-label="Tiến trình xử lý CV">
        {/* progress line behind the circles: filled up to the last finished step */}
        <span className="absolute left-[12.5%] right-[12.5%] top-5 h-0.5 bg-sc-line" aria-hidden="true" />
        <span className="absolute left-[12.5%] top-5 h-0.5 origin-left bg-sc-success-text transition-transform duration-500 ease-sc-out" aria-hidden="true"
          style={{ width: '75%', transform: `scaleX(${Math.max(0, steps.filter((x) => x.state === 'done').length - 1) / 3})` }} />
        {steps.map(({ label, state, icon: Icon }, i) => (
          <li key={label} className="relative flex flex-col items-center gap-1.5 text-center" aria-current={state === 'running' ? 'step' : undefined}>
            <span className={`flex h-10 w-10 items-center justify-center rounded-full ring-4 ring-white transition-colors duration-300 ${
              state === 'done' ? 'bg-sc-success-bg text-sc-success-text'
                : state === 'running' ? 'bg-sc-info-bg text-sc-primary'
                  : state === 'failed' ? 'bg-sc-error-bg text-sc-danger-text' : 'bg-sc-line text-sc-muted'}`}>
              {state === 'done' ? <Check className="h-5 w-5" strokeWidth={2.2} />
                : state === 'running' ? <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" strokeWidth={2} />
                  : state === 'failed' ? <AlertTriangle className="h-5 w-5" strokeWidth={2} />
                    : <Icon className="h-5 w-5" strokeWidth={1.8} />}
            </span>
            <span className={`text-[12px] ${state === 'done' || state === 'running' ? 'font-semibold text-sc-ink' : state === 'failed' ? 'font-semibold text-sc-danger-text' : 'text-sc-muted'}`}>
              {i + 1}. {label}{state === 'running' ? '…' : state === 'failed' ? ' lỗi' : ''}
            </span>
          </li>
        ))}
      </ol>

      {parsed && (
        <>
          {/* Compact summary strip. "Đã vào hồ sơ có level" was removed with the old Skill Level display. */}
          <dl className="mt-5 flex flex-wrap divide-x divide-sc-line rounded-xl bg-sc-page">
            {[
              { label: 'Kỹ năng tìm thấy', value: list.length },
              { label: 'Độ tin cậy cao (≥ 80%)', value: sure },
            ].map((s) => (
              <div key={s.label} className="flex min-w-[140px] flex-1 items-baseline gap-2 px-4 py-3">
                <dt className="order-2 text-[13px] text-sc-muted">{s.label}</dt>
                <dd className="order-1 text-[22px] font-bold leading-none text-sc-primary">{skills.isPending ? '…' : s.value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-5">
            <p className="text-[13px] font-semibold text-sc-ink">Kỹ năng hệ thống đọc được từ CV</p>
            {skills.isPending ? (
              <SkeletonItem className="mt-2 h-16 w-full" />
            ) : list.length === 0 ? (
              <p className="mt-2 text-[13px] text-sc-muted">Chưa nhận ra kỹ năng nào. Thêm mục "Kỹ năng" rõ ràng trong CV rồi tải phiên bản mới.</p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                {list.map((s) => (
                  <span key={s.id} title={s.evidence ?? undefined}
                    className={`rounded-full border px-3 py-1 text-[13px] ${(s.confidence ?? 1) >= 0.8 ? 'border-sc-success-text/40 bg-sc-success-bg/50 text-sc-ink' : 'border-sc-line text-sc-muted'}`}>
                    {s.name}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/jobs" className="inline-flex items-center gap-1.5 rounded-[10px] bg-sc-primary px-4 py-2 text-[14px] font-semibold text-white transition-colors hover:bg-sc-primary-hover">
              Xem việc phù hợp <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/assessments" className="inline-flex items-center gap-1.5 rounded-[10px] border border-sc-primary/70 px-4 py-2 text-[14px] font-semibold text-sc-primary transition-colors hover:bg-sc-surface/40">
              Xác thực kỹ năng bằng bài đánh giá
            </Link>
          </div>
        </>
      )}
    </ScCard>
  );
}
