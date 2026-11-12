'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Clock, Sparkles, XCircle } from 'lucide-react';
import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { ScBadge } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScProgress } from '@/components/sc/progress';
import { ConfirmDialog } from '@/components/ui/dialog';
import { cn } from '@/utils/cn';
import { formatDateTime } from '@/utils/format';
import { confidenceLabel } from '@/utils/skill-level';
import { useAssessment, useStartAssessment, useSubmitAssessment } from '../api/assessments-api';
import type { AssessmentAttempt, AssessmentQuestion } from '../types';
import { DISCLAIMER } from './disclaimer';

/** One assessment attempt: the questions while it runs, the explained result once graded. */
export function AssessmentAttemptView({ id }: { id: string }) {
  const attempt = useAssessment(id);
  if (attempt.isPending) return <LoadingSkeleton rows={5} className="[&>div]:h-24" />;
  if (attempt.isError) return <ErrorState message={attempt.error.message} onRetry={() => attempt.refetch()} />;
  const a = attempt.data;
  if (a.status === 'IN_PROGRESS') return <RunningAttempt attempt={a} />;
  if (a.status === 'EXPIRED') return <ExpiredAttempt attempt={a} />;
  return <GradedAttempt attempt={a} />;
}

function useSecondsLeft(expiresAt: string) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return Math.max(0, Math.floor((new Date(expiresAt).getTime() - now) / 1000));
}

function RunningAttempt({ attempt }: { attempt: AssessmentAttempt }) {
  const toast = useToast();
  const submit = useSubmitAssessment(attempt.id);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [confirming, setConfirming] = useState(false);
  const secondsLeft = useSecondsLeft(attempt.expiresAt);
  const answered = Object.keys(answers).length;
  const total = attempt.questions.length;

  function send() {
    setConfirming(false);
    submit.mutate(
      attempt.questions.map((q) => ({ questionId: q.id, answer: answers[q.id] ?? null })),
      { onError: (e) => toast(e.message, 'danger') },
    );
  }

  return (
    <div className="space-y-5">
      <ScCard className="sticky top-[84px] z-10 flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[20px] font-bold text-sc-primary">Đánh giá kỹ năng {attempt.skillName}</h1>
          <p className="text-xs text-sc-muted">Đã trả lời {answered}/{total} câu · bộ câu hỏi {attempt.scoringVersion}</p>
        </div>
        <div className="flex items-center gap-3">
          <ScBadge kind={secondsLeft < 120 ? 'error' : 'match'} icon={<Clock className="h-3 w-3" />}>
            <span aria-live="polite">{Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}</span>
          </ScBadge>
          <ScButton onClick={() => (answered < total ? setConfirming(true) : send())} disabled={submit.isPending}>
            Nộp bài
          </ScButton>
        </div>
      </ScCard>

      <BankNotice attempt={attempt} />

      <ol className="space-y-4">
        {attempt.questions.map((q, i) => (
          <li key={q.id}>
            <QuestionCard question={q} index={i + 1} value={answers[q.id] ?? null}
              onChange={(key) => setAnswers((prev) => ({ ...prev, [q.id]: key }))} />
          </li>
        ))}
      </ol>

      <ConfirmDialog
        open={confirming}
        title="Nộp bài khi còn câu chưa trả lời?"
        message={`Bạn còn ${total - answered} câu chưa trả lời. Câu bỏ trống được tính 0 điểm; nếu trả lời quá ít câu, kết quả sẽ là "chưa đủ dữ liệu".`}
        confirmLabel="Nộp bài"
        loading={submit.isPending}
        onConfirm={send}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}

/** Says plainly when the questions were written by AI and not yet reviewed by a person. */
function BankNotice({ attempt, className }: { attempt: AssessmentAttempt; className?: string }) {
  if (attempt.bankReviewed) return null;
  return (
    <p className={cn('flex items-start gap-2 rounded-[10px] bg-sc-info-bg/60 p-3 text-xs text-sc-ink', className)}>
      <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sc-primary" />
      Bộ câu hỏi cho kỹ năng này do AI tạo và được AI giải lại để kiểm tra đáp án, nhưng chưa được giảng viên duyệt.
      Độ tin cậy của kết quả vì vậy được giới hạn thấp hơn bài đã duyệt.
    </p>
  );
}

function QuestionCard({ question, index, value, onChange }: {
  question: AssessmentQuestion; index: number; value: string | null; onChange?: (key: string) => void;
}) {
  const graded = question.correct !== undefined;
  return (
    <ScCard className="p-5 sm:p-6">
      <fieldset>
        <legend className="flex flex-wrap items-center gap-2 text-sm font-semibold text-sc-ink">
          <span>Câu {index}.</span> <span>{question.prompt}</span>
          {graded && (question.correct
            ? <ScBadge kind="success">Đúng</ScBadge>
            : <ScBadge kind="error">{question.yourAnswer ? 'Chưa đúng' : 'Bỏ trống'}</ScBadge>)}
        </legend>
        <p className="mt-0.5 text-xs text-sc-muted">{question.competencyName} · Level {question.level}</p>
        {question.codeSnippet && (
          <pre className="mt-3 overflow-x-auto rounded-control bg-slate-900 p-3 text-xs leading-relaxed text-slate-100"><code>{question.codeSnippet}</code></pre>
        )}
        <div className="mt-3 grid gap-2">
          {question.options.map((o) => {
            const chosen = (graded ? question.yourAnswer : value) === o.key;
            return (
              <label key={o.key}
                className={cn(
                  'flex items-start gap-2.5 rounded-[10px] border px-4 py-3 text-[14px]',
                  chosen ? 'border-sc-primary bg-sc-surface/40' : 'border-sc-line',
                  graded ? 'cursor-default' : 'cursor-pointer hover:bg-sc-surface/20',
                )}>
                <input type="radio" name={`q-${question.id}`} value={o.key} checked={chosen} disabled={graded}
                  onChange={() => onChange?.(o.key)} className="mt-0.5 accent-sc-primary" />
                <span><strong className="mr-1">{o.key}.</strong>{o.text}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
    </ScCard>
  );
}

function GradedAttempt({ attempt }: { attempt: AssessmentAttempt }) {
  const sufficient = attempt.result === 'ASSESSED';
  const confidence = confidenceLabel(attempt.confidence);
  return (
    <div className="space-y-5">
      <ScCard className="p-5 sm:p-6">
        <p className="text-xs text-sc-muted">Kết quả đánh giá · {attempt.gradedAt ? formatDateTime(attempt.gradedAt) : ''} · {attempt.scoringVersion}</p>
        <h1 className="mt-1 text-[26px] font-bold text-sc-primary">{attempt.skillName}</h1>
        {sufficient ? (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span className="text-[34px] font-bold text-sc-primary">Level {attempt.assessedLevel}/5</span>
            <ScBadge kind="match" icon={null}>Điểm {Math.round((attempt.score ?? 0) * 100)}%</ScBadge>
            {confidence && <ScBadge kind="neutral" icon={null}>{confidence}</ScBadge>}
          </div>
        ) : (
          <p className="mt-3 text-sm font-semibold text-sc-danger-text">
            Chưa đủ dữ liệu để xếp trình độ: số câu đã trả lời quá ít. Hệ thống không gán level cho lần này.
          </p>
        )}
        {attempt.assessedLevel === 0 && sufficient && (
          <p className="mt-2 text-sm text-sc-muted">Level 0 nghĩa là đã đánh giá nhưng chưa đạt tiêu chí Level 1, không phải “chưa đánh giá”.</p>
        )}
        {attempt.breakdown && <p className="mt-3 text-xs text-sc-muted">Cách quy đổi: {attempt.breakdown.levelRule}</p>}
        <p className="mt-1 text-xs text-sc-muted">{DISCLAIMER}</p>
        <BankNotice attempt={attempt} className="mt-3" />
        <div className="mt-4 flex flex-wrap gap-2">
          <ScButton href="/roadmap">Xem lộ trình học</ScButton>
          <ScButton variant="outline" href={`/assessments?skill=${attempt.skillId}`}>Đánh giá lại</ScButton>
        </div>
      </ScCard>

      {attempt.breakdown && (
        <ScCard className="p-5">
          <h2 className="text-[18px] font-bold text-sc-primary">Theo từng nhóm năng lực</h2>
          <ul className="mt-3 space-y-3">
            {attempt.breakdown.competencies.map((c) => {
              const pct = c.max ? Math.round((c.earned / c.max) * 100) : 0;
              return (
                <li key={c.code}>
                  <div className="flex justify-between gap-2 text-sm">
                    <span className="font-semibold text-sc-ink">Level {c.level} · {c.name}</span>
                    <span className="shrink-0 text-sc-muted">{c.earned}/{c.max} điểm</span>
                  </div>
                  <ScProgress value={pct} className="mt-1" barClassName={pct >= 60 ? undefined : 'bg-sc-danger-text'} />
                </li>
              );
            })}
          </ul>
        </ScCard>
      )}

      <section>
        <h2 className="text-[18px] font-bold text-sc-primary">Câu trả lời của bạn</h2>
        <p className="text-xs text-sc-muted">Đáp án đúng không được hiển thị để bài đánh giá lại vẫn có ý nghĩa.</p>
        <ol className="mt-3 space-y-4">
          {attempt.questions.map((q, i) => (
            <li key={q.id}><QuestionCard question={q} index={i + 1} value={q.yourAnswer ?? null} /></li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function ExpiredAttempt({ attempt }: { attempt: AssessmentAttempt }) {
  const router = useRouter();
  const toast = useToast();
  const start = useStartAssessment();
  return (
    <ScCard className="mx-auto max-w-lg p-8 text-center">
      <XCircle className="mx-auto h-8 w-8 text-sc-danger-text" strokeWidth={1.6} />
      <h1 className="mt-2 text-[20px] font-bold text-sc-primary">Bài đánh giá {attempt.skillName} đã hết giờ</h1>
      <p className="mt-1 text-sm text-sc-muted">Lần này không được chấm và không ảnh hưởng tới trình độ của bạn.</p>
      <ScButton className="mt-4" disabled={start.isPending}
        leftIcon={<CheckCircle2 className="h-4 w-4" />}
        onClick={() => start.mutate(attempt.skillId, {
          onSuccess: (next) => router.push(`/assessments/${next.id}`),
          onError: (e) => toast(e.message, 'danger'),
        })}>
        Làm lại
      </ScButton>
    </ScCard>
  );
}
