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

/** "Đánh giá kỹ năng": the skills of the CURRENT CV only, with their level, and the attempt history. */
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
      {/* Tổng quan (cùng kiểu thẻ "Lộ trình học kỹ năng" của Figma) */}
      <ScCard className="p-6">
        <h1 className="text-[22px] font-bold text-sc-primary">Đánh giá kỹ năng</h1>
        <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-center">
          <ScDonut value={pct} size={96} strokeWidth={11} />
          <div className="space-y-1 text-[14px]">
            <p className="text-[16px] font-bold text-sc-primary">Đã đánh giá {assessed}/{rows.length} kỹ năng trong CV</p>
            <p className="text-sc-ink">
              Kỹ năng có trong CV chưa cho biết trình độ. Làm bài để có mức đã kiểm tra; mức tự khai báo không được coi là đã xác minh.
            </p>
            <p className="text-[12px] text-sc-muted">{DISCLAIMER}</p>
          </div>
        </div>
      </ScCard>

      <ScCard className="p-5 sm:p-6">
        <h2 className="text-[18px] font-bold text-sc-primary">Kỹ năng trong CV hiện tại</h2>
        {rows.length === 0 ? (
          <EmptyState
            className="mt-4"
            icon={<ClipboardCheck className="h-5 w-5" />}
            title={levels.data.cvVersionId ? 'CV hiện tại chưa có kỹ năng nhận diện được' : 'Chưa có CV đã phân tích'}
            description="Danh sách chỉ gồm kỹ năng trong CV mới nhất. Tải CV lên để hệ thống nhận diện kỹ năng, rồi quay lại đây để đánh giá."
            action={<ScButton href="/student/cv">Tải CV</ScButton>}
          />
        ) : (
          <ul className="mt-4 space-y-3">
            {rows.map((row, i) => <SkillRow key={row.skillId} row={row} index={i + 1} focused={row.skillId === focusSkillId} />)}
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
      <h2 className="text-[18px] font-bold text-sc-primary">Lịch sử đánh giá</h2>
      {history.isPending ? (
        <LoadingSkeleton rows={2} className="mt-3" />
      ) : history.isError ? (
        <ErrorState className="mt-3" message={history.error.message} onRetry={() => history.refetch()} />
      ) : (
        <>
          {shown.length === 0 ? (
            <p className="mt-2 text-sm text-sc-muted">Chưa có bài đánh giá nào cho kỹ năng trong CV hiện tại.</p>
          ) : (
            <div className="mt-3 overflow-x-auto rounded-xl border border-sc-line">
              <table className="w-full text-left text-[14px]">
                <thead className="bg-sc-page text-[12px] text-sc-muted">
                  <tr>
                    <th className="px-4 py-2 font-semibold">Kỹ năng</th>
                    <th className="px-4 py-2 font-semibold">Bắt đầu</th>
                    <th className="px-4 py-2 font-semibold">Kết quả</th>
                    <th className="px-4 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-sc-line">
                  {shown.map((a) => (
                    <tr key={a.id}>
                      <td className="px-4 py-2 font-semibold text-sc-ink">
                        {a.skillName}
                        {!currentSkillIds.has(a.skillId) && <span className="ml-1 text-xs font-normal text-sc-muted">(không còn trong CV)</span>}
                      </td>
                      <td className="px-4 py-2 text-sc-muted">{formatDateTime(a.startedAt)}</td>
                      <td className="px-4 py-2">{resultText(a)}</td>
                      <td className="px-4 py-2 text-right">
                        <ScButton variant="outline" className="px-3 py-1.5 text-xs" href={`/assessments/${a.id}`}>
                          {a.status === 'IN_PROGRESS' ? 'Tiếp tục' : 'Xem'}
                        </ScButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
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

function resultText(a: AttemptSummary): string {
  if (a.status === 'EXPIRED') return 'Hết giờ';
  if (a.status === 'IN_PROGRESS') return 'Đang làm';
  return a.result === 'ASSESSED' ? `Level ${a.assessedLevel}/5 · ${Math.round((a.score ?? 0) * 100)}%` : 'Chưa đủ dữ liệu';
}

function SkillRow({ row, index, focused }: { row: Row; index: number; focused: boolean }) {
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
    <li className={cn('flex flex-col gap-3 rounded-xl border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between', focused ? 'border-sc-input-line bg-sc-info-bg/40' : 'border-sc-line')}>
      <div className="flex min-w-0 items-center gap-4">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sc-primary text-[13px] font-bold text-white">{index}</span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[16px] font-bold text-sc-title">{row.skillName}</span>
            <SkillLevelBadge level={row.level} />
          </div>
          <p className="mt-0.5 text-[12px] text-sc-muted">
            Có trong CV hiện tại
            {row.assessmentAvailable ? '' : ' · chưa có bài đánh giá cho kỹ năng này'}
            {start.isPending && ' · Lần đầu với kỹ năng này: AI đang soạn và tự kiểm tra câu hỏi ở nền (khoảng 1–3 phút; nếu rời trang, lần sau bấm lại là vào bài ngay)'}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 gap-2 sm:pl-4">
        {assessed && row.level.attemptId && (
          <ScButton variant="outline" className="h-9 px-4 text-[13px]" href={`/assessments/${row.level.attemptId}`}>
            Xem kết quả
          </ScButton>
        )}
        {row.assessmentAvailable && (
          <ScButton className="h-9 px-4 text-[13px]" onClick={begin} disabled={start.isPending}>
            {start.isPending ? 'Đang chuẩn bị bài…' : assessed ? 'Đánh giá lại' : 'Đánh giá kỹ năng'}
          </ScButton>
        )}
      </div>
    </li>
  );
}
