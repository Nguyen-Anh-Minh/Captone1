'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ClipboardCheck } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScDonut } from '@/components/sc/donut';
import { SkillLevelBadge } from '@/components/sc/skill-level-badge';
import { formatDateTime } from '@/utils/format';
import { cn } from '@/utils/cn';
import { useAssessmentHistory, useSkillLevels, useStartAssessment } from '../api/assessments-api';
import type { AttemptSummary, SkillLevels } from '../types';
import { DISCLAIMER } from './disclaimer';

type Row = SkillLevels['skills'][number];

/** "Đánh giá kỹ năng": the skills of the CURRENT CV only, whether each was checked, and the attempt history. */
export function AssessmentsHome({ focusSkillId }: { focusSkillId: number | null }) {
  const levels = useSkillLevels();

  if (levels.isPending) return <LoadingSkeleton rows={4} className="[&>div]:h-16" />;
  if (levels.isError) return <ErrorState message={levels.error.message} onRetry={() => levels.refetch()} />;

  const rows: Row[] = [...levels.data.skills].sort((a, b) =>
    Number(b.skillId === focusSkillId) - Number(a.skillId === focusSkillId)
    || Number(a.level.status === 'ASSESSED') - Number(b.level.status === 'ASSESSED')
    || a.skillName.localeCompare(b.skillName));
  const assessed = rows.filter((s) => s.level.status === 'ASSESSED').length;

  const pct = rows.length ? Math.round((assessed / rows.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Tổng quan: % đã kiểm tra + 2 con số, một dòng giải thích (Candidate redesign 2026-12-06) */}
      <section className="flex flex-col gap-5 rounded-2xl bg-white p-6 shadow-subtle ring-1 ring-slate-200 sm:flex-row sm:items-center">
        <ScDonut value={pct} size={88} strokeWidth={10} />
        <div className="min-w-0 flex-1">
          <h1 className="text-[22px] font-bold text-slate-900">Đánh giá kỹ năng</h1>
          <p className="mt-1 text-[14px] leading-relaxed text-slate-600">
            Làm bài kiểm tra ngắn để biết chủ đề nào đã vững, chủ đề nào cần ôn. Kết quả không phải chứng chỉ nghề nghiệp.
          </p>
          <p className="mt-1 text-[12px] text-slate-500">{DISCLAIMER}</p>
        </div>
        <dl className="grid shrink-0 grid-cols-2 gap-3 sm:w-[240px]">
          <div className="rounded-xl bg-slate-50 px-4 py-3">
            <dt className="text-[12px] text-slate-500">Đã kiểm tra</dt>
            <dd className="text-[22px] font-bold leading-tight text-slate-900">{assessed}<span className="text-[14px] font-medium text-slate-400">/{rows.length}</span></dd>
          </div>
          <div className="rounded-xl bg-slate-50 px-4 py-3">
            <dt className="text-[12px] text-slate-500">Chưa kiểm tra</dt>
            <dd className="text-[22px] font-bold leading-tight text-slate-900">{rows.length - assessed}</dd>
          </div>
        </dl>
      </section>

      <ScCard className="overflow-hidden p-0">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <h2 className="text-[17px] font-semibold text-slate-900">Kỹ năng trong CV hiện tại</h2>
          <span className="text-[13px] text-slate-500">{rows.length} kỹ năng</span>
        </div>
        {rows.length === 0 ? (
          <EmptyState
            className="m-5"
            icon={<ClipboardCheck className="h-5 w-5" />}
            title={levels.data.cvVersionId ? 'CV hiện tại chưa có kỹ năng nhận diện được' : 'Chưa có CV đã phân tích'}
            description="Danh sách chỉ gồm kỹ năng trong CV mới nhất. Tải CV lên để hệ thống nhận diện kỹ năng, rồi quay lại đây để đánh giá."
            action={<ScButton href="/student/cv">Tải CV</ScButton>}
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {rows.map((row) => <SkillRow key={row.skillId} row={row} focused={row.skillId === focusSkillId} />)}
          </ul>
        )}
      </ScCard>

      <AttemptHistory currentSkillIds={new Set(rows.map((r) => r.skillId))} />
    </div>
  );
}

/** Attempts on the current CV's skills; attempts on skills no longer in the CV stay one click away. */
function AttemptHistory({ currentSkillIds }: { currentSkillIds: Set<number> }) {
  const history = useAssessmentHistory();
  const [showAll, setShowAll] = useState(false);

  const all: AttemptSummary[] = history.data ?? [];
  const shown = showAll ? all : all.filter((a) => currentSkillIds.has(a.skillId));
  const hidden = all.length - all.filter((a) => currentSkillIds.has(a.skillId)).length;

  return (
    <ScCard className="p-5 sm:p-6">
      <h2 className="text-[17px] font-semibold text-slate-900">Lịch sử làm bài</h2>
      {history.isPending ? (
        <LoadingSkeleton rows={2} className="mt-3" />
      ) : history.isError ? (
        <ErrorState className="mt-3" message={history.error.message} onRetry={() => history.refetch()} />
      ) : (
        <>
          {shown.length === 0 ? (
            <p className="mt-2 text-sm text-sc-muted">Chưa có bài đánh giá nào cho kỹ năng trong CV hiện tại.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {shown.map((a) => (
                <li key={a.id} className="flex items-center gap-3 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold text-slate-900">
                      {a.skillName}
                      {!currentSkillIds.has(a.skillId) && <span className="ml-1 text-[12px] font-normal text-slate-500">(không còn trong CV)</span>}
                    </span>
                    <span className="block text-[12px] text-slate-500">{formatDateTime(a.startedAt)}</span>
                  </span>
                  <span className={cn('shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-semibold', resultTone(a))}>{resultText(a)}</span>
                  <ScButton variant="outline" className="h-8 shrink-0 px-3 text-[12px]" href={`/assessments/${a.id}`}>
                    {a.status === 'IN_PROGRESS' ? 'Tiếp tục' : 'Xem'}
                  </ScButton>
                </li>
              ))}
            </ul>
          )}
          {hidden > 0 && (
            <button type="button" className="mt-2 text-xs font-semibold text-sc-primary hover:underline" onClick={() => setShowAll((v) => !v)}>
              {showAll ? 'Chỉ hiện kỹ năng trong CV hiện tại' : `Xem thêm ${hidden} bài của kỹ năng không còn trong CV`}
            </button>
          )}
        </>
      )}
    </ScCard>
  );
}

function resultTone(a: AttemptSummary): string {
  if (a.status === 'IN_PROGRESS') return 'bg-sc-info-bg text-sc-primary';
  if (a.status === 'EXPIRED' || a.result !== 'ASSESSED') return 'bg-slate-100 text-slate-600';
  return 'bg-sc-success-bg text-sc-success-text';
}

function resultText(a: AttemptSummary): string {
  if (a.status === 'EXPIRED') return 'Hết giờ';
  if (a.status === 'IN_PROGRESS') return 'Đang làm';
  return a.result === 'ASSESSED' ? `Điểm ${Math.round((a.score ?? 0) * 100)}%` : 'Chưa đủ dữ liệu';
}

function SkillRow({ row, focused }: { row: Row; focused: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const start = useStartAssessment();
  const assessed = row.level.status === 'ASSESSED';

  function begin() {
    start.mutate(row.skillId, {
      onSuccess: (attempt) => router.push(`/assessments/${attempt.id}`),
      onError: (e) => toast(e.message, 'danger'),
    });
  }

  return (
    <li className={cn('flex flex-col gap-3 px-5 py-4 transition-colors duration-fast sm:flex-row sm:items-center sm:justify-between sm:px-6',
      focused ? 'bg-sc-info-bg/50' : 'hover:bg-slate-50/70')}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[15px] font-semibold text-slate-900">{row.skillName}</span>
          <SkillLevelBadge level={row.level} />
        </div>
        <p className="mt-0.5 text-[12px] text-slate-500">
          {row.assessmentAvailable ? (assessed ? 'Đã có kết quả, có thể làm lại' : 'Có bài kiểm tra') : 'Chưa có bài kiểm tra cho kỹ năng này'}
          {start.isPending && ' · AI đang soạn và tự kiểm tra câu hỏi (khoảng 1–3 phút; rời trang thì lần sau bấm lại là vào bài ngay)'}
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        {assessed && row.level.attemptId && (
          <ScButton variant="outline" className="h-9 px-4 text-[13px]" href={`/assessments/${row.level.attemptId}`}>
            Xem kết quả
          </ScButton>
        )}
        {row.assessmentAvailable && (
          <ScButton variant={assessed ? 'outline' : 'primary'} className="h-9 px-4 text-[13px]" onClick={begin} disabled={start.isPending}>
            {start.isPending ? 'Đang chuẩn bị bài…' : assessed ? 'Làm lại' : 'Làm bài'}
          </ScButton>
        )}
      </div>
    </li>
  );
}
