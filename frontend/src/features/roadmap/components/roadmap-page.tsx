'use client';

import Link from 'next/link';
import { useMemo, useState, type ReactNode } from 'react';
import { Briefcase, Building2, CheckCircle2, ChevronDown, ClipboardCheck, Compass, FileUp, Layers } from 'lucide-react';
import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScDonut } from '@/components/sc/donut';
import { cn } from '@/utils/cn';
import { formatDate } from '@/utils/format';
import { useMyRoadmap, useSetProgress, useSkillJobs, useTargetJobs } from '../api/roadmap-api';
import type { LearningStatus, RoadmapItem } from '../types';
import { LearningPlanPanel } from './learning-plan-panel';

/**
 * "Lộ trình học kỹ năng" (MASTER PROMPT ADDENDUM §11–§12): computed by Core from the current CV and what open jobs of
 * the student's industry really ask. Skills are grouped by the specialization of the career taxonomy, so the content
 * follows the student's field (health, accounting, marketing…) without any industry written in this code.
 * No skill levels and no week plan on screen.
 */
export function RoadmapPage() {
  const [jobId, setJobId] = useState<string | null>(null);
  const roadmap = useMyRoadmap(jobId);
  const targets = useTargetJobs();

  const targetSelect = (
    <label className="relative inline-flex items-center">
      <span className="sr-only">Vị trí mục tiêu</span>
      <select value={jobId ?? ''} onChange={(e) => setJobId(e.target.value || null)}
        className="h-9 max-w-[280px] cursor-pointer appearance-none truncate rounded-[8px] border border-sc-line bg-white pl-3 pr-8 text-[13px] text-sc-muted outline-none focus:border-sc-primary">
        <option value="">Tất cả việc làm phù hợp ngành của bạn</option>
        {targets.data?.map((j) => <option key={j.id} value={j.id}>{j.title} — {j.company.name}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 h-4 w-4 text-sc-muted" aria-hidden="true" />
    </label>
  );

  if (roadmap.isPending) return <LoadingSkeleton rows={4} className="[&>div]:h-28" />;
  if (roadmap.isError) return <ErrorState message={roadmap.error.message} onRetry={() => roadmap.refetch()} />;
  return <RoadmapBody data={roadmap.data} targetSelect={targetSelect} />;
}

const STATUS: Record<'HAVE' | 'CONFIRMED' | 'MISSING', { label: string; className: string }> = {
  CONFIRMED: { label: 'Đã xác nhận qua bài đánh giá', className: 'bg-sc-success-bg text-sc-success-text' },
  HAVE: { label: 'Có trong CV', className: 'bg-sc-info-bg text-sc-primary' },
  MISSING: { label: 'Chưa có trong hồ sơ', className: 'bg-sc-error-bg text-sc-danger-text' },
};
const statusOf = (i: RoadmapItem) => (i.state === 'ACHIEVED' ? 'CONFIRMED' : i.inCv ? 'HAVE' : 'MISSING');

function RoadmapBody({ data, targetSelect }: { data: NonNullable<ReturnType<typeof useMyRoadmap>['data']>; targetSelect: ReactNode }) {
  const missing = data.items.filter((i) => !i.inCv && i.state !== 'ACHIEVED');
  const have = data.items.filter((i) => i.inCv || i.state === 'ACHIEVED');
  const done = data.items.length ? Math.round((have.length / data.items.length) * 100) : 0;
  // Learning progress is what the student marks (Chưa bắt đầu / Đang học / Đã học xong); it is NOT the coverage above
  // and does not change any match score (Candidate redesign 2026-11-28: the two are shown apart).
  const learning = missing.filter((i) => i.progress === 'IN_PROGRESS').length;
  const learned = missing.filter((i) => i.progress === 'READY').length;
  const groups = useMemo(() => {
    const map = new Map<string, { industry: string | null; domain: string | null; items: RoadmapItem[] }>();
    for (const i of data.items) {
      const key = i.knowledge?.group ?? 'Kỹ năng theo yêu cầu tuyển dụng';
      const g = map.get(key) ?? { industry: i.knowledge?.industry ?? null, domain: i.knowledge?.domain ?? null, items: [] };
      g.items.push(i);
      map.set(key, g);
    }
    // Groups with the most skills still missing first; "Kỹ năng chung" (skills of every industry) last.
    return [...map.entries()].sort(([ka, a], [kb, b]) =>
      Number(a.industry === null) - Number(b.industry === null)
      || b.items.filter((x) => !x.inCv).length - a.items.filter((x) => !x.inCv).length || ka.localeCompare(kb, 'vi'));
  }, [data.items]);

  return (
    <div className="space-y-6">
      <ScCard className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-[22px] font-bold text-sc-primary">Lộ trình học kỹ năng</h1>
          {targetSelect}
        </div>
        <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="flex flex-col items-center">
            <ScDonut value={done} size={96} strokeWidth={11} />
            <span className="mt-1 text-[12px] font-medium text-slate-500">Độ phủ kỹ năng</span>
          </div>
          <div className="space-y-1 text-[14px]">
            <p className="text-[16px] font-bold text-sc-primary">{data.title}</p>
            <p className="text-sc-ink">
              Hồ sơ đã có <b className="text-sc-success-text">{have.length}</b>/{data.items.length} kỹ năng các tin yêu cầu ·{' '}
              <b className="text-sc-danger-text">{missing.length}</b> kỹ năng còn thiếu
            </p>
            {missing.length > 0 && (
              <p className="text-[13px] text-slate-600">
                Tiến độ học bạn tự đánh dấu: <b className="text-slate-800">{learning}</b> đang học · <b className="text-slate-800">{learned}</b> đã học xong
                <span className="text-slate-500"> (không làm thay đổi điểm phù hợp)</span>
              </p>
            )}
            <p className="text-[12px] text-sc-muted">Tổng hợp từ {data.jobCount} tin tuyển dụng đang mở{data.sectors?.length ? ` thuộc ngành ${data.sectors.join(', ')}` : ''}.</p>
          </div>
        </div>
      </ScCard>

      {!data.hasCv && (
        <ScCard className="flex flex-col items-start gap-3 border-sc-primary/30 bg-sc-info-bg/50 p-4 sm:flex-row sm:items-center">
          <FileUp className="h-5 w-5 shrink-0 text-sc-primary" />
          <p className="flex-1 text-[14px] text-sc-ink">Bạn chưa có CV đã phân tích. Tải CV lên để lộ trình dựa trên kỹ năng thật của bạn.</p>
          <ScButton href="/student/cv">Tải CV</ScButton>
        </ScCard>
      )}

      {data.items.length === 0 && !data.jobId && data.sectors?.length === 0 ? (
        <ScCard className="p-8 text-center">
          <Compass className="mx-auto h-8 w-8 text-sc-primary" strokeWidth={1.6} />
          <p className="mt-2 text-[15px] font-bold text-sc-ink">Chưa xác định được ngành của bạn</p>
          <p className="mt-1 text-[13px] text-sc-muted">CV chưa nêu kỹ năng chuyên môn nào hệ thống nhận ra. Chọn Lĩnh vực trong hồ sơ hoặc chọn một vị trí mục tiêu ở trên.</p>
          <ScButton href="/student/profile" className="mt-3">Chọn Lĩnh vực</ScButton>
        </ScCard>
      ) : data.items.length === 0 && (
        <ScCard className="p-8 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-sc-success-text" strokeWidth={1.6} />
          <p className="mt-2 text-[15px] font-bold text-sc-ink">
            {data.jobId ? 'Tin đã chọn chưa khai báo kỹ năng yêu cầu' : `Chưa có việc làm đang mở thuộc ngành ${data.sectors?.join(', ') ?? 'của bạn'}`}
          </p>
        </ScCard>
      )}

      {groups.map(([name, g], idx) => (
        <RoadmapGroup key={name} name={name} group={g} defaultOpen={idx === 0} />
      ))}

      <p className="text-[12px] text-sc-muted">
        AI hỗ trợ phân tích và gợi ý kế hoạch học — kết quả dùng để tham khảo, không bảo đảm được tuyển dụng. Với nghề cần bằng cấp hoặc
        giấy phép hành nghề, tự học và bài trắc nghiệm không thay thế đào tạo chính quy hay giấy phép.
      </p>
    </div>
  );
}

/** One collapsible group (accordion); the first group starts open, the others show their counts only. */
function RoadmapGroup({ name, group: g, defaultOpen }: { name: string; group: { industry: string | null; domain: string | null; items: RoadmapItem[] }; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const missingCount = g.items.filter((x) => !x.inCv && x.state !== 'ACHIEVED').length;
  const id = `rm-${name.replace(/\W+/g, '-')}`;
  return (
    <section className="rounded-2xl bg-white shadow-subtle ring-1 ring-slate-200">
      <h2>
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}
          className="flex w-full items-center gap-3 rounded-2xl px-5 py-4 text-left transition-colors duration-fast hover:bg-slate-50">
          <Layers className="h-4 w-4 shrink-0 text-sc-primary" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-bold text-sc-primary">{name}</span>
            <span className="mt-0.5 block text-[13px] font-normal text-slate-500">
              {g.industry ? [g.industry, g.domain].filter(Boolean).join(' › ') : 'Dùng được ở nhiều ngành nghề'}
            </span>
          </span>
          <span className={cn('shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-semibold', missingCount ? 'bg-sc-error-bg text-sc-danger-text' : 'bg-sc-success-bg text-sc-success-text')}>
            {missingCount ? `${missingCount}/${g.items.length} còn thiếu` : `Đủ ${g.items.length} kỹ năng`}
          </span>
          <ChevronDown className={cn('h-5 w-5 shrink-0 text-slate-400 transition-transform duration-std ease-sc-out', open && 'rotate-180')} aria-hidden="true" />
        </button>
      </h2>
      {open && (
        <ol id={id} className="space-y-3 px-5 pb-5 animate-fade-in">{g.items.map((item) => <SkillCard key={item.skillId} item={item} />)}</ol>
      )}
    </section>
  );
}

const PROGRESS_OPTIONS: { value: LearningStatus; label: string }[] = [
  { value: 'NOT_STARTED', label: 'Chưa bắt đầu' },
  { value: 'IN_PROGRESS', label: 'Đang học' },
  { value: 'READY', label: 'Đã học xong' },
];

function SkillCard({ item }: { item: RoadmapItem }) {
  const toast = useToast();
  const setProgress = useSetProgress();
  const [panel, setPanel] = useState<'jobs' | 'plan' | null>(null);
  const k = item.knowledge;
  const st = STATUS[statusOf(item)];
  const jobCount = k?.jobCount ?? item.demandCount;

  function choose(status: LearningStatus) {
    if (status === item.progress) return;
    setProgress.mutate({ skillId: item.skillId, status }, {
      onSuccess: () => toast('Đã cập nhật tiến độ học.', 'success'),
      onError: (e) => toast(e.message, 'danger'),
    });
  }

  return (
    <li>
      <div className="rounded-xl border border-slate-200 p-4 transition-colors duration-fast hover:border-slate-300">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[16px] font-semibold text-slate-900">{item.skillName}</h3>
              <span className={cn('rounded-full px-2.5 py-0.5 text-[12px] font-semibold', st.className)}>{st.label}</span>
              {k ? (
                <>
                  {k.requiredCount > 0 && <span className="rounded-full bg-sc-error-bg px-2.5 py-0.5 text-[12px] font-semibold text-sc-danger-text">Bắt buộc ở {k.requiredCount} tin</span>}
                  {k.preferredCount > 0 && <span className="rounded-full bg-sc-match-bg px-2.5 py-0.5 text-[12px] font-semibold text-sc-match-text">Ưu tiên ở {k.preferredCount} tin</span>}
                </>
              ) : <span className="rounded-full bg-sc-page px-2.5 py-0.5 text-[12px] font-semibold text-sc-muted">{item.required ? 'Bắt buộc' : 'Ưu tiên'}</span>}
            </div>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-sc-ink">
              <span className="inline-flex items-center gap-1.5"><Briefcase className="h-3.5 w-3.5 text-sc-primary" />{jobCount} tin tuyển dụng</span>
              {k && <span className="inline-flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5 text-sc-primary" />{k.companyCount} doanh nghiệp</span>}
            </p>
            {k && (k.prerequisites.length > 0 || k.related.length > 0) && (
              <div className="mt-2 space-y-1 text-[12px]">
                {k.prerequisites.length > 0 && <p><span className="text-sc-muted">Nên học trước: </span>{k.prerequisites.join(', ')}</p>}
                {k.related.length > 0 && <p><span className="text-sc-muted">Kỹ năng liên quan: </span>{k.related.join(', ')}</p>}
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" aria-expanded={panel === 'jobs'} onClick={() => setPanel((p) => (p === 'jobs' ? null : 'jobs'))}
              className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-[13px] font-semibold text-sc-primary transition-colors duration-fast hover:bg-slate-100">
              Xem {jobCount} việc làm<ChevronDown className={cn('h-4 w-4 transition-transform duration-std ease-sc-out', panel === 'jobs' && 'rotate-180')} />
            </button>
            {item.state !== 'ACHIEVED' && (
              <ScButton variant="outline" className="h-9 px-3 text-[13px]" aria-expanded={panel === 'plan'} onClick={() => setPanel((p) => (p === 'plan' ? null : 'plan'))}>
                Kế hoạch học
              </ScButton>
            )}
            {item.assessmentAvailable && (
              <ScButton className="h-9 px-3 text-[13px]" href={`/assessments?skill=${item.skillId}`} leftIcon={<ClipboardCheck className="h-3.5 w-3.5" />}>
                Kiểm tra kiến thức
              </ScButton>
            )}
          </div>
        </div>

        {item.state !== 'ACHIEVED' && !item.inCv && (
          <div role="radiogroup" aria-label={`Tiến độ học ${item.skillName}`} className="mt-3 inline-flex overflow-hidden rounded-[8px] border border-sc-input-line/40 bg-white">
            {PROGRESS_OPTIONS.map((o) => (
              <button key={o.value} type="button" role="radio" aria-checked={item.progress === o.value} disabled={setProgress.isPending} onClick={() => choose(o.value)}
                className={cn('px-3 py-1.5 text-[12px] font-semibold transition-colors', item.progress === o.value ? 'bg-sc-primary text-white' : 'text-sc-muted hover:bg-sc-surface/40')}>
                {o.label}
              </button>
            ))}
          </div>
        )}

        {panel === 'jobs' && <SkillJobs skillId={item.skillId} />}
        {panel === 'plan' && <LearningPlanPanel skillId={item.skillId} skillName={item.skillName} targetLevel={item.targetLevel} />}
      </div>
    </li>
  );
}

function SkillJobs({ skillId }: { skillId: number }) {
  const jobs = useSkillJobs(skillId, true);
  if (jobs.isPending) return <LoadingSkeleton rows={2} className="mt-3" />;
  if (jobs.isError) return <ErrorState className="mt-3" message={jobs.error.message} onRetry={() => jobs.refetch()} />;
  if (!jobs.data.length) return <p className="mt-3 text-[13px] text-sc-muted">Hiện không có tin đang mở yêu cầu kỹ năng này.</p>;
  return (
    <ul className="mt-3 divide-y divide-sc-line rounded-xl border border-sc-line">
      {jobs.data.map((j) => (
        <li key={j.id}>
          <Link href={`/jobs/${j.id}`} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 hover:bg-sc-page">
            <span className="min-w-0">
              <span className="block truncate text-[14px] font-semibold text-sc-ink">{j.title}</span>
              <span className="block truncate text-[12px] text-sc-muted">{j.companyName}{j.location ? ` · ${j.location}` : ''}{j.expiresAt ? ` · hạn ${formatDate(j.expiresAt)}` : ''}</span>
            </span>
            <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', j.requirement === 'REQUIRED' ? 'bg-sc-error-bg text-sc-danger-text' : 'bg-sc-match-bg text-sc-match-text')}>
              {j.requirement === 'REQUIRED' ? 'Bắt buộc' : 'Ưu tiên'}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
