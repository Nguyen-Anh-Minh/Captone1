'use client';

import { useState, type ReactNode } from 'react';
import { CheckCircle2, ChevronDown, ClipboardCheck, Compass, FileUp, Target } from 'lucide-react';
import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { ScBadge } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScDonut } from '@/components/sc/donut';
import { SkillLevelBadge } from '@/components/sc/skill-level-badge';
import { cn } from '@/utils/cn';
import { targetLevelLabel } from '@/utils/skill-level';
import { useMyRoadmap, useSetProgress, useTargetJobs } from '../api/roadmap-api';
import type { LearningStatus, RoadmapItem } from '../types';
import { LearningPlanPanel } from './learning-plan-panel';

/**
 * "Lộ trình học kỹ năng": computed by Core from the current CV, assessed levels and what open jobs ask.
 * Three steps: assess what the CV already shows, learn what is missing, re-assess to prove progress.
 */
export function RoadmapPage() {
  const [jobId, setJobId] = useState<string | null>(null);
  const roadmap = useMyRoadmap(jobId);
  const targets = useTargetJobs();

  const targetSelect = (
    <label className="relative inline-flex items-center">
      <span className="sr-only">Vị trí mục tiêu</span>
      <select
        value={jobId ?? ''}
        onChange={(e) => setJobId(e.target.value || null)}
        className="h-9 max-w-[280px] cursor-pointer appearance-none truncate rounded-[8px] border border-sc-line bg-white pl-3 pr-8 text-[13px] text-sc-muted outline-none focus:border-sc-primary"
      >
        <option value="">Tất cả việc làm đang mở</option>
        {targets.data?.map((j) => (
          <option key={j.id} value={j.id}>{j.title} — {j.company.name}</option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 h-4 w-4 text-sc-muted" aria-hidden="true" />
    </label>
  );

  if (roadmap.isPending) return <LoadingSkeleton rows={4} className="[&>div]:h-28" />;
  if (roadmap.isError) return <ErrorState message={roadmap.error.message} onRetry={() => roadmap.refetch()} />;
  return <RoadmapBody data={roadmap.data} targetSelect={targetSelect} />;
}

function RoadmapBody({ data, targetSelect }: { data: NonNullable<ReturnType<typeof useMyRoadmap>['data']>; targetSelect: ReactNode }) {
  const toAssess = data.items.filter((i) => i.state === 'NEEDS_ASSESSMENT');
  const toLearn = data.items.filter((i) => i.state === 'TO_LEARN');
  const achieved = data.items.filter((i) => i.state === 'ACHIEVED');
  const done = data.items.length ? Math.round((achieved.length / data.items.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Tổng quan lộ trình (Figma: vòng % + mục tiêu + số kỹ năng / số tuần) */}
      <ScCard className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-[22px] font-bold text-sc-primary">Lộ trình học kỹ năng</h1>
          {targetSelect}
        </div>
        <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-center">
          <ScDonut value={done} size={96} strokeWidth={11} />
          <div className="space-y-1 text-[14px]">
            <p className="text-[16px] font-bold text-sc-primary">{data.title}</p>
            <p className="text-sc-ink">Hoàn thành lộ trình sẽ đạt <b className="text-sc-success-text">100%</b> kỹ năng mục tiêu</p>
            <p className="text-sc-ink">
              {toLearn.length} kỹ năng cần học{data.totalWeeks > 0 ? ` - khoảng ${data.totalWeeks} tuần` : ''}
              {toAssess.length > 0 ? ` · ${toAssess.length} kỹ năng cần đánh giá` : ''}
            </p>
            <p className="text-[12px] text-sc-muted">
              Tổng hợp từ {data.jobCount} tin đang mở. Chỉ bài đánh giá mới xác nhận một kỹ năng đã đạt.
            </p>
          </div>
        </div>
      </ScCard>

      {!data.hasCv && (
        <ScCard className="flex flex-col items-start gap-3 border-sc-primary/30 bg-sc-info-bg/50 p-4 sm:flex-row sm:items-center">
          <FileUp className="h-5 w-5 shrink-0 text-sc-primary" />
          <p className="flex-1 text-[14px] text-sc-ink">
            Bạn chưa có CV đã phân tích, nên mọi kỹ năng đang được coi là “cần học”. Tải CV lên để lộ trình dựa trên kỹ năng thật của bạn.
          </p>
          <ScButton href="/student/cv">Tải CV</ScButton>
        </ScCard>
      )}

      {data.items.length === 0 && !data.jobId && data.sectors?.length === 0 ? (
        <ScCard className="p-8 text-center">
          <Compass className="mx-auto h-8 w-8 text-sc-primary" strokeWidth={1.6} />
          <p className="mt-2 text-[15px] font-bold text-sc-ink">Chưa xác định được ngành của bạn</p>
          <p className="mt-1 text-[13px] text-sc-muted">
            CV chưa nêu kỹ năng chuyên môn nào hệ thống nhận ra. Chọn Lĩnh vực trong hồ sơ hoặc chọn một vị trí mục tiêu ở trên.
          </p>
          <ScButton href="/student/profile" className="mt-3">Chọn Lĩnh vực</ScButton>
        </ScCard>
      ) : data.items.length === 0 && (
        <ScCard className="p-8 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-sc-success-text" strokeWidth={1.6} />
          <p className="mt-2 text-[15px] font-bold text-sc-ink">
            {data.jobId ? 'Tin đã chọn chưa khai báo kỹ năng yêu cầu' : `Chưa có việc làm đang mở thuộc ngành ${data.sectors?.join(', ') ?? 'của bạn'}`}
          </p>
          <p className="mt-1 text-[13px] text-sc-muted">Chọn vị trí mục tiêu khác.</p>
        </ScCard>
      )}

      {toAssess.length > 0 && (
        <Section title="Kỹ năng có trong CV, cần đánh giá" hint="CV cho biết bạn có kỹ năng này nhưng chưa cho biết trình độ. Đánh giá trước để biết có cần học thêm không.">
          {toAssess.map((item, i) => <AssessCard key={item.skillId} item={item} index={i + 1} />)}
        </Section>
      )}

      {toLearn.length > 0 && (
        <Section title="Kỹ năng cần học" hint="Theo thứ tự nên học: kỹ năng bắt buộc và được nhiều tin yêu cầu trước.">
          {toLearn.map((item, i) => <LearnCard key={item.skillId} item={item} index={i + 1} />)}
        </Section>
      )}

      {achieved.length > 0 && <AchievedList items={achieved} />}

      <p className="text-[12px] text-sc-muted">
        AI hỗ trợ phân tích và gợi ý kế hoạch học – kết quả dùng để tham khảo và phát triển năng lực, không bảo đảm được tuyển dụng.
      </p>
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-[18px] font-bold text-sc-primary">{title}</h2>
      <p className="mt-0.5 text-[13px] text-sc-muted">{hint}</p>
      <ol className="mt-4 space-y-4">{children}</ol>
    </section>
  );
}

function SkillHeader({ item, index, action }: { item: RoadmapItem; index: number; action?: ReactNode }) {
  return (
    <div className="flex items-start gap-4">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sc-primary text-[15px] font-bold text-white">{index}</span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="text-[18px] font-bold text-sc-ink">{item.skillName}</h3>
          <ScBadge kind={item.required ? 'error' : 'score'} icon={null}>{item.required ? 'Ưu tiên cao' : 'Trung bình'}</ScBadge>
          {item.weekFrom !== null && (
            <ScBadge kind="success" icon={null}>
              Tuần {item.weekFrom}{item.weekTo !== item.weekFrom ? ` - ${item.weekTo}` : ''}
            </ScBadge>
          )}
        </div>
        <p className="mt-1 text-[13px] text-sc-ink">
          Cần cho {item.demandCount > 1 ? `${item.demandCount} việc` : 'việc'}: {item.jobTitles.slice(0, 3).join(', ') || item.reason}
        </p>
        <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[13px] text-sc-muted">
          <Target className="h-3.5 w-3.5 text-sc-primary" strokeWidth={1.8} />
          Hiện tại <SkillLevelBadge level={item.level} /> → cần {targetLevelLabel(item.targetLevel, item.targetLevelSource)}
        </p>
      </div>
      {action && <div className="hidden shrink-0 sm:block">{action}</div>}
    </div>
  );
}

function AssessCard({ item, index }: { item: RoadmapItem; index: number }) {
  const action = item.assessmentAvailable && (
    <ScButton href={`/assessments?skill=${item.skillId}`} leftIcon={<ClipboardCheck className="h-4 w-4" />}>Đánh giá kỹ năng</ScButton>
  );
  return (
    <li>
      <ScCard className="p-5">
        <SkillHeader item={item} index={index} action={action} />
        {action && <div className="mt-3 sm:hidden">{action}</div>}
      </ScCard>
    </li>
  );
}

const PROGRESS_OPTIONS: { value: LearningStatus; label: string }[] = [
  { value: 'NOT_STARTED', label: 'Chưa bắt đầu' },
  { value: 'IN_PROGRESS', label: 'Đang học' },
  { value: 'READY', label: 'Đã học xong' },
];

function LearnCard({ item, index }: { item: RoadmapItem; index: number }) {
  const toast = useToast();
  const setProgress = useSetProgress();
  const [open, setOpen] = useState(false);

  function choose(status: LearningStatus) {
    if (status === item.progress) return;
    setProgress.mutate({ skillId: item.skillId, status }, {
      onSuccess: () => toast(status === 'READY'
        ? `Đã ghi nhận. Làm bài đánh giá lại ${item.skillName} để xác nhận trình độ.`
        : 'Đã cập nhật tiến độ học.', 'success'),
      onError: (e) => toast(e.message, 'danger'),
    });
  }

  return (
    <li>
      <ScCard className={cn('p-5', item.progress === 'READY' && 'border-sc-success-text/40')}>
        <SkillHeader item={item} index={index} />

        <div className="mt-4 flex flex-col gap-3 rounded-[10px] bg-sc-info-bg/60 px-4 py-3 sm:ml-[52px] sm:flex-row sm:items-center sm:justify-between">
          <div role="radiogroup" aria-label={`Tiến độ học ${item.skillName}`} className="inline-flex overflow-hidden rounded-[8px] border border-sc-input-line/40 bg-white">
            {PROGRESS_OPTIONS.map((o) => (
              <button key={o.value} type="button" role="radio" aria-checked={item.progress === o.value}
                disabled={setProgress.isPending} onClick={() => choose(o.value)}
                className={cn('px-3 py-1.5 text-[13px] font-semibold transition-colors',
                  item.progress === o.value ? 'bg-sc-primary text-white' : 'bg-white text-sc-muted hover:bg-sc-surface/40')}>
                {o.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {item.nextAction === 'REASSESS' ? (
              <ScButton className="h-9" href={`/assessments?skill=${item.skillId}`}
                leftIcon={<ClipboardCheck className="h-3.5 w-3.5" />}>
                Đánh giá lại để xác nhận
              </ScButton>
            ) : item.assessmentAvailable && (
              <ScButton variant="outline" className="h-9 px-3 text-[13px]" href={`/assessments?skill=${item.skillId}`}>
                Đã biết kỹ năng này? Đánh giá
              </ScButton>
            )}
            <ScButton variant="outline" className="h-9 px-3 text-[13px]" onClick={() => setOpen((v) => !v)}
              aria-expanded={open} rightIcon={<ChevronDown className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} />}>
              Kế hoạch học
            </ScButton>
          </div>
        </div>

        {open && <LearningPlanPanel skillId={item.skillId} skillName={item.skillName} targetLevel={item.targetLevel} />}
      </ScCard>
    </li>
  );
}

function AchievedList({ items }: { items: RoadmapItem[] }) {
  return (
    <ScCard className="p-6">
      <h2 className="text-[18px] font-bold text-sc-primary">Kỹ năng bạn đã có</h2>
      <p className="mt-0.5 text-[13px] text-sc-muted">Bài đánh giá cho thấy bạn đã đạt mức các tin yêu cầu.</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {items.map((i) => (
          <li key={i.skillId}>
            <ScBadge kind="success">{i.skillName} · {i.level.value}/5</ScBadge>
          </li>
        ))}
      </ul>
    </ScCard>
  );
}
