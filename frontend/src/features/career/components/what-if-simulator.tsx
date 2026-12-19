'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, FlaskConical, Info, Plus, Search, X } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScInput, ScSelect } from '@/components/sc/field';
import { ScPanel } from '@/components/sc/page';
import { cn } from '@/utils/cn';
import { scoreTone } from '@/utils/tone';
import { useSimulate, useSkillCatalog, useTargetJobs, type CatalogSkill, type SimulationSide } from '../api/career-api';

const MAX = 10;

/**
 * Career What-If Simulator (MASTER PROMPT §15). The student picks a target job and up to 10 skills they plan to learn;
 * Core + AI score a COPY of their current profile with the real matching engine. Nothing is saved: not the skills, not
 * the score, and HR never sees it.
 */
export function WhatIfSimulator({ initialJobId, initialSkillIds }: { initialJobId?: string; initialSkillIds?: number[] }) {
  const targets = useTargetJobs();
  const catalog = useSkillCatalog();
  const simulate = useSimulate();
  const [jobId, setJobId] = useState(initialJobId ?? '');
  const [chosen, setChosen] = useState<number[]>(initialSkillIds ?? []);
  const [search, setSearch] = useState('');

  const byName = useMemo(() => new Map((catalog.data ?? []).map((s) => [s.canonicalName.toLowerCase(), s])), [catalog.data]);
  const byId = useMemo(() => new Map((catalog.data ?? []).map((s) => [s.id, s])), [catalog.data]);
  const target = targets.data?.jobs.find((t) => t.job?.id === jobId);

  useEffect(() => {
    if (!jobId && targets.data?.jobs[0]?.job) setJobId(targets.data.jobs[0].job.id);
  }, [jobId, targets.data]);
  useEffect(() => { simulate.reset(); }, [jobId, chosen]); // eslint-disable-line react-hooks/exhaustive-deps

  // Skills of the target job worth learning, as on the job page: missing ones, then the ones only covered by a related
  // skill or still to verify (a 0-missing job can still gain points from them). One click to add.
  const toCatalog = (names: string[]) => names.map((n) => byName.get(n.toLowerCase())).filter((s): s is CatalogSkill => !!s);
  const missing = toCatalog(target?.missingSkills ?? []);
  const partialNames = [...new Set([...(target?.partialSkills ?? []), ...(target?.unverifiedSkills ?? [])])]
    .filter((n) => !(target?.missingSkills ?? []).some((m) => m.toLowerCase() === n.toLowerCase()));
  const partial = toCatalog(partialNames);
  const results = search.trim().length >= 2
    ? (catalog.data ?? []).filter((s) => s.canonicalName.toLowerCase().includes(search.trim().toLowerCase()) && !chosen.includes(s.id)).slice(0, 8)
    : [];

  function add(id: number) {
    setChosen((c) => (c.includes(id) || c.length >= MAX ? c : [...c, id]));
    setSearch('');
  }

  if (targets.isPending) return <LoadingSkeleton rows={4} />;
  if (targets.isError) return <ErrorState message={targets.error.message} onRetry={() => targets.refetch()} />;
  if (!targets.data.cvVersionId) {
    return <EmptyState icon={<FlaskConical className="h-6 w-6" />} title="Cần CV đã phân tích" description="Tải CV lên để mô phỏng dựa trên hồ sơ thật của bạn."
      action={<ScButton href="/student/cv">Tải CV</ScButton>} />;
  }
  if (!targets.data.jobs.length) {
    return <EmptyState icon={<FlaskConical className="h-6 w-6" />} title="Chưa có việc làm phù hợp để mô phỏng" description="Khi có tin tuyển dụng cùng lĩnh vực với CV, bạn có thể chọn ở đây." />;
  }

  const res = simulate.data;
  return (
    <div className="space-y-5">
      <p className="flex items-start gap-2 rounded-xl bg-sc-info-bg px-4 py-3 text-[13px] text-sc-primary">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        Đây là kết quả <strong className="mx-1">giả định</strong>: hệ thống chấm lại hồ sơ hiện tại cộng thêm các kỹ năng bạn chọn, bằng đúng công cụ đánh giá dùng cho tin tuyển dụng. Kỹ năng giả định không được lưu vào hồ sơ và nhà tuyển dụng không nhìn thấy.
      </p>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ScPanel title="1. Công việc mục tiêu">
          <label htmlFor="whatif-job" className="sr-only">Công việc mục tiêu</label>
          <ScSelect id="whatif-job" value={jobId} onChange={(e) => { setJobId(e.target.value); setChosen([]); }}>
            {jobId && !target && <option value={jobId}>Tin tuyển dụng bạn vừa xem</option>}
            {targets.data.jobs.map((t) => <option key={t.job!.id} value={t.job!.id}>{t.job!.title} — {t.job!.companyName} ({t.score}%)</option>)}
          </ScSelect>
          {target && (
            <p className="mt-2 text-[13px] text-sc-muted">
              Điểm phù hợp hiện tại: <strong className="text-sc-ink">{target.score}%</strong> · còn thiếu {target.missingSkills.length} kỹ năng
              {partialNames.length > 0 && <> · {partialNames.length} kỹ năng mới có liên quan hoặc cần xác minh</>}.{' '}
              <Link href={`/jobs/${target.job!.id}`} className="font-semibold text-sc-primary hover:underline">Xem tin</Link>
            </p>
          )}
        </ScPanel>
        <ScPanel title="2. Kỹ năng dự định học" description={`Tối đa ${MAX} kỹ năng, chọn từ danh mục.`}>
          {missing.length > 0 && (
            <div className="mb-3">
              <p className="mb-1.5 text-[12px] font-semibold text-sc-muted">Tin này còn thiếu</p>
              <div className="flex flex-wrap gap-1.5">
                {missing.map((s) => (
                  <button key={s.id} type="button" disabled={chosen.includes(s.id) || chosen.length >= MAX} onClick={() => add(s.id)}
                    className="inline-flex items-center gap-1 rounded-full border border-sc-danger-text/40 bg-sc-error-bg px-2.5 py-1 text-[12px] font-semibold text-sc-danger-text disabled:opacity-40">
                    <Plus className="h-3 w-3" /> {s.canonicalName}
                  </button>
                ))}
              </div>
            </div>
          )}
          {partial.length > 0 && (
            <div className="mb-3">
              <p className="mb-1.5 text-[12px] font-semibold text-sc-muted">Mới có kỹ năng liên quan / cần xác minh</p>
              <div className="flex flex-wrap gap-1.5">
                {partial.map((s) => (
                  <button key={s.id} type="button" disabled={chosen.includes(s.id) || chosen.length >= MAX} onClick={() => add(s.id)}
                    className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[12px] font-semibold text-amber-800 disabled:opacity-40">
                    <Plus className="h-3 w-3" /> {s.canonicalName}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sc-muted" aria-hidden="true" />
            <label htmlFor="whatif-skill" className="sr-only">Tìm kỹ năng khác</label>
            <ScInput id="whatif-skill" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm kỹ năng khác (ít nhất 2 ký tự)" className="pl-10" />
            {results.length > 0 && (
              <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl border border-sc-line bg-white shadow-lg">
                {results.map((s) => (
                  <li key={s.id}><button type="button" onClick={() => add(s.id)} className="w-full px-3 py-2 text-left text-[13px] hover:bg-sc-page">{s.canonicalName}{s.sector ? <span className="text-sc-muted"> · {s.sector}</span> : null}</button></li>
                ))}
              </ul>
            )}
          </div>
          <div className="mt-3 flex min-h-8 flex-wrap gap-1.5">
            {chosen.length === 0 ? <span className="text-[13px] text-sc-muted">Chưa chọn kỹ năng nào.</span> : chosen.map((id) => (
              <span key={id} className="inline-flex items-center gap-1 rounded-full bg-sc-info-bg px-2.5 py-1 text-[12px] font-semibold text-sc-primary">
                {byId.get(id)?.canonicalName ?? `#${id}`}
                <button type="button" aria-label={`Bỏ ${byId.get(id)?.canonicalName ?? id}`} onClick={() => setChosen((c) => c.filter((x) => x !== id))}><X className="h-3 w-3" /></button>
              </span>
            ))}
          </div>
        </ScPanel>
      </div>
      <div className="flex justify-end">
        <ScButton disabled={!jobId || !chosen.length || simulate.isPending} onClick={() => simulate.mutate({ jobId, skillIds: chosen })} leftIcon={<FlaskConical className="h-4 w-4" />}>
          {simulate.isPending ? 'Đang mô phỏng…' : 'Mô phỏng'}
        </ScButton>
      </div>
      {simulate.isError && <ErrorState message={simulate.error.message} onRetry={() => simulate.mutate({ jobId, skillIds: chosen })} />}
      {res && res.status !== 'SUCCESS' && (
        <ScCard className="p-5 text-[14px] text-sc-muted">
          {res.status === 'PROCESSING' ? 'CV đang được phân tích, hãy thử lại sau ít phút.' : res.status === 'NO_CV' ? 'Bạn chưa có CV đã phân tích.' : res.message ?? 'Chưa mô phỏng được cho tin này.'}
        </ScCard>
      )}
      {res?.status === 'SUCCESS' && res.before && res.after && <Result before={res.before} after={res.after} newly={res.newlyMatched ?? []} already={res.alreadyHad ?? []} jobId={jobId} />}
    </div>
  );
}

/** Related-only and still-to-verify skills of one side, without the ones already listed as missing. */
const partialOf = (side: SimulationSide) =>
  [...new Set([...(side.partialSkills ?? []), ...(side.unverifiedSkills ?? [])])].filter((n) => !side.missingSkills.includes(n));

function Score({ side, label }: { side: SimulationSide; label: string }) {
  const enough = side.dataSufficiency !== 'INSUFFICIENT' && side.overallScore != null;
  return (
    <div className="flex-1 rounded-2xl border border-sc-line p-4 text-center">
      <p className="text-[13px] text-sc-muted">{label}</p>
      {enough ? <p className={cn('mt-1 inline-block rounded-full px-4 py-1 text-[26px] font-extrabold', scoreTone(side.overallScore!).pill)}>{side.overallScore}%</p>
        : <p className="mt-2 text-[15px] font-semibold text-sc-muted">Chưa đủ dữ liệu</p>}
      <p className="mt-1 text-[12px] text-sc-muted">
        {side.matchedSkills.length} kỹ năng phù hợp · {side.missingSkills.length} còn thiếu
        {partialOf(side).length > 0 && <> · {partialOf(side).length} cần xác minh</>}
      </p>
    </div>
  );
}

function Result({ before, after, newly, already, jobId }: { before: SimulationSide; after: SimulationSide; newly: string[]; already: string[]; jobId: string }) {
  const delta = before.overallScore != null && after.overallScore != null ? after.overallScore - before.overallScore : null;
  const unmet = after.eligibilityStatus === 'REQUIREMENTS_NOT_MET';
  return (
    <ScPanel title="Kết quả giả định" description="So sánh hồ sơ hiện tại với hồ sơ giả định. Không phải điểm phù hợp chính thức.">
      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
        <Score side={before} label="Hiện tại" />
        <ArrowRight className="mx-auto h-6 w-6 shrink-0 rotate-90 text-sc-muted sm:rotate-0" aria-hidden="true" />
        <Score side={after} label="Nếu học thêm" />
      </div>
      {delta !== null && (
        <p className="mt-3 text-center text-[14px] font-semibold text-sc-ink">
          {delta > 0 ? `Tăng ${delta} điểm phần trăm` : delta === 0 ? 'Không thay đổi điểm' : `Giảm ${Math.abs(delta)} điểm phần trăm`}
        </p>
      )}
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <p className="mb-1.5 text-[13px] font-semibold text-sc-ink">Yêu cầu được đáp ứng thêm</p>
          {newly.length ? <div className="flex flex-wrap gap-1.5">{newly.map((n) => <span key={n} className="rounded-full bg-sc-success-bg px-2.5 py-1 text-[12px] font-semibold text-sc-success-text">{n}</span>)}</div>
            : <p className="text-[13px] text-sc-muted">Không có yêu cầu kỹ năng nào thay đổi.</p>}
          {already.length > 0 && <p className="mt-2 text-[12px] text-sc-muted">Bạn đã có: {already.join(', ')} (không tính thêm).</p>}
        </div>
        <div>
          <p className="mb-1.5 text-[13px] font-semibold text-sc-ink">Vẫn còn thiếu</p>
          {after.missingSkills.length > 0 && <div className="flex flex-wrap gap-1.5">{after.missingSkills.map((n) => <span key={n} className="rounded-full bg-sc-error-bg px-2.5 py-1 text-[12px] font-semibold text-sc-danger-text">{n}</span>)}</div>}
          {partialOf(after).length > 0 && (
            <div className="mt-2">
              <p className="mb-1 text-[12px] text-sc-muted">Mới có kỹ năng liên quan / cần xác minh:</p>
              <div className="flex flex-wrap gap-1.5">{partialOf(after).map((n) => <span key={n} className="rounded-full bg-sc-match-bg px-2.5 py-1 text-[12px] font-semibold text-sc-match-text">{n}</span>)}</div>
            </div>
          )}
          {after.missingSkills.length === 0 && partialOf(after).length === 0 && <p className="text-[13px] text-sc-muted">Không còn kỹ năng nào thiếu.</p>}
        </div>
      </div>
      {unmet && (after.eligibilityReasons?.length ?? 0) > 0 && (
        <div className="mt-4 rounded-xl bg-sc-error-bg px-4 py-3 text-[13px] text-sc-danger-text">
          <p className="font-semibold">Điều kiện bắt buộc vẫn chưa đáp ứng (học kỹ năng không thay thế được):</p>
          <ul className="mt-1 list-disc pl-5">{after.eligibilityReasons!.map((r) => <li key={r}>{r}</li>)}</ul>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <ScButton variant="outline" href={`/jobs/${jobId}`}>Xem tin tuyển dụng</ScButton>
        <ScButton variant="outline" href="/roadmap">Mở lộ trình học</ScButton>
      </div>
    </ScPanel>
  );
}
