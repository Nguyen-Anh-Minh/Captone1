'use client';

import { CheckSquare, Hammer, ListChecks, Sparkles } from 'lucide-react';
import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { isPreparing, useLearningPlan } from '../api/roadmap-api';
import { RESOURCE_TYPE_LABEL } from '../types';

/** AI learning plan for one skill and target level, generated once on the server and shared. */
export function LearningPlanPanel({ skillId, skillName, targetLevel }: { skillId: number; skillName: string; targetLevel: number }) {
  const plan = useLearningPlan(skillId, targetLevel, true);

  if (plan.isPending || (plan.isSuccess && isPreparing(plan.data))) {
    return (
      <div className="mt-4">
        <p className="mb-2 text-xs text-sc-muted">
          AI đang soạn kế hoạch học {skillName} ở nền (lần đầu khoảng 1–2 phút). Bạn có thể rời trang, lần sau mở lại sẽ có ngay.
        </p>
        <LoadingSkeleton rows={3} />
      </div>
    );
  }
  if (plan.isError) {
    return (
      <ErrorState className="mt-4" title="Chưa tạo được kế hoạch học"
        message={`${plan.error.message} Trong lúc chờ, bạn vẫn có thể học theo yêu cầu của tin tuyển dụng.`}
        onRetry={() => plan.refetch()} />
    );
  }

  const p = plan.data;
  if (isPreparing(p)) return null; // narrowed above; keeps the type checker happy
  return (
    <div className="mt-4 space-y-4 border-t border-sc-line pt-4 text-sm">
      <p className="flex items-start gap-2 text-sc-ink">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-sc-primary" />
        <span><strong>Mục tiêu:</strong> {p.summary}</span>
      </p>

      <ul className="list-disc space-y-1 pl-5 text-xs text-sc-ink">
        {p.objectives.map((o) => <li key={o}>{o}</li>)}
      </ul>

      <div>
        <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-sc-muted"><ListChecks className="h-3.5 w-3.5" /> Các bước</h4>
        <ol className="mt-2 space-y-2">
          {p.steps.map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sc-surface text-[11px] font-bold text-sc-primary">{i + 1}</span>
              <div>
                <p className="text-xs font-semibold text-sc-ink">{s.title} <span className="font-normal text-sc-muted">· ~{s.hours} giờ</span></p>
                <p className="text-xs text-sc-muted">{s.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="rounded-control bg-sc-surface/30 p-3">
        <h4 className="flex items-center gap-1.5 text-xs font-bold text-sc-ink"><Hammer className="h-3.5 w-3.5" /> Bài thực hành: {p.practiceProject.title}</h4>
        <p className="mt-1 text-xs text-sc-muted">{p.practiceProject.description}</p>
        <ul className="mt-2 space-y-1">
          {p.practiceProject.acceptanceCriteria.map((c) => (
            <li key={c} className="flex items-start gap-1.5 text-xs text-sc-ink"><CheckSquare className="mt-0.5 h-3 w-3 shrink-0 text-sc-primary" />{c}</li>
          ))}
        </ul>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wide text-sc-muted">Nguồn học gợi ý</h4>
          <ul className="mt-1 space-y-1 text-xs text-sc-ink">
            {p.resources.map((r) => <li key={r.name}><span className="text-sc-muted">{RESOURCE_TYPE_LABEL[r.type]}:</span> {r.name}</li>)}
          </ul>
        </div>
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wide text-sc-muted">Tự kiểm tra trước khi đánh giá lại</h4>
          <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-sc-ink">
            {p.selfCheck.map((c) => <li key={c}>{c}</li>)}
          </ul>
        </div>
      </div>
      <p className="text-[11px] text-sc-muted">Kế hoạch do AI gợi ý, thời lượng là ước tính. Tên tài liệu chỉ để tham khảo; hãy tìm bản chính thức.</p>
    </div>
  );
}
