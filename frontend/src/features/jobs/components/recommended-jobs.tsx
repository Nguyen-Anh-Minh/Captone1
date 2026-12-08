'use client';

import Link from 'next/link';
import { Compass, Sparkles, Star } from 'lucide-react';
import { SkeletonItem } from '@/components/feedback/states';
import { ScEligibilityBadge, ScMatchScore } from '@/components/sc/match-explanation';
import { ScPreferenceFit } from '@/components/sc/preference-fit';
import { scoreTone } from '@/utils/tone';
import { useRecommendedJobs, type AdjacentJob } from '../api/jobs-api';

/**
 * "Việc phù hợp với bạn": the best open jobs for the student's current CV, ranked by OKF. Hidden for others.
 * `show` (jobs page tabs, Candidate redesign 2026-11-28): 'top' = the ranked list only, 'adjacent' = "Cùng lĩnh vực"
 * only; 'all' = both, as before.
 */
export function RecommendedJobs({ enabled, show = 'all' }: { enabled: boolean; show?: 'all' | 'top' | 'adjacent' }) {
  const query = useRecommendedJobs(enabled);
  if (!enabled) return null;
  if (query.isPending) return <SkeletonItem className="mt-6 h-24 w-full" />;
  if (query.isError) {
    return <p className="mt-6 text-[13px] text-sc-muted">Chưa tải được gợi ý việc phù hợp: {query.error.message}</p>;
  }
  if (!query.data.cvVersionId) {
    return (
      <p className="mt-6 rounded-2xl border border-dashed border-sc-line bg-white p-4 text-[14px] text-sc-muted">
        <Link href="/student/cv" className="font-semibold text-sc-primary hover:underline">Tải CV lên</Link> để nhận gợi ý việc phù hợp với kỹ năng của bạn.
      </p>
    );
  }
  const adjacent = query.data.adjacent ?? [];
  const sectors = query.data.sectors ?? [];
  if (sectors.length === 0 && query.data.sectors !== undefined) {
    // ADR-0008: the CV shows no sector-specific skill and the profile has no "Lĩnh vực" -> say so, never guess.
    return (
      <p className="mt-6 rounded-2xl border border-dashed border-sc-line bg-white p-4 text-[14px] text-sc-muted">
        Chưa xác định được ngành từ CV của bạn (CV chưa nêu kỹ năng chuyên môn nào hệ thống nhận ra).{' '}
        <Link href="/student/profile" className="font-semibold text-sc-primary hover:underline">Chọn Lĩnh vực trong hồ sơ</Link>{' '}
        hoặc bổ sung mục Kỹ năng vào CV để nhận gợi ý việc phù hợp.
      </p>
    );
  }
  if (show === 'adjacent' && adjacent.length === 0) {
    return (
      <p className="mt-6 rounded-2xl border border-dashed border-sc-line bg-white p-4 text-[14px] text-sc-muted">
        Chưa có việc cùng lĩnh vực cần học thêm: các việc cùng lĩnh vực với hồ sơ đều đã nằm trong tab Phù hợp với CV, hoặc chưa có tin đang mở.
      </p>
    );
  }
  if (query.data.items.length === 0 && adjacent.length === 0) {
    return (
      <p className="mt-6 rounded-2xl border border-dashed border-sc-line bg-white p-4 text-[14px] text-sc-muted">
        Chưa có việc làm đang mở thuộc ngành {sectors.join(', ')}. Hãy quay lại sau hoặc xem tất cả việc làm bên dưới.
      </p>
    );
  }

  return (
    <>
    {show !== 'adjacent' && query.data.items.length > 0 && (
    <section className="mt-6 rounded-2xl border border-sc-line bg-white p-4 sm:p-5" aria-label="Việc phù hợp với bạn">
      <h2 className="flex items-center gap-2 text-[16px] font-bold text-sc-ink">
        <Sparkles className="h-4 w-4 text-sc-primary" aria-hidden="true" /> Việc phù hợp với bạn
      </h2>
      <p className="mt-1 text-[12px] text-sc-muted">
        Xếp theo mức độ phù hợp giữa CV hiện tại và yêu cầu của từng tin. Nguyện vọng của bạn không làm thay đổi điểm này.
      </p>
      {sectors.length > 0 && <SectorLine sectors={sectors} source={query.data.sectorSource ?? null} />}
      {/* grid-cols-1 + min-w-0: a long title is truncated instead of widening the track (overflowed to 521 px at 375 px). */}
      <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {query.data.items.slice(0, show === 'top' ? 10 : 6).map((r, i) => (
          <li key={r.job.id} className="min-w-0">
            {/* Not enough CV data: no provisional bar or colour, the badge says "chưa đủ dữ liệu" (same rule as ScMatchScore). */}
            <Link href={`/jobs/${r.job.id}`} className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition-all hover:-translate-y-0.5 hover:shadow-[0_6px_18px_rgba(21,49,120,0.08)] ${
              r.dataSufficiency === 'INSUFFICIENT' ? 'border-sc-line hover:border-sc-primary' : 'border-amber-200 bg-gradient-to-br from-amber-50/70 to-white hover:border-amber-400'}`}>
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${
                r.dataSufficiency === 'INSUFFICIENT' ? 'bg-sc-primary text-white' : 'bg-gradient-to-br from-amber-300 to-yellow-400 text-amber-950'}`}>{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="flex min-w-0 items-center gap-1.5">
                  {r.dataSufficiency !== 'INSUFFICIENT' && <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500" aria-label="Phù hợp CV" />}
                  <span className="truncate text-[14px] font-semibold text-sc-ink">{r.job.title}</span>
                </span>
                <span className="block truncate text-[12px] text-sc-muted">
                  {r.job.companyName}{r.missingSkills.length ? ` · còn thiếu: ${r.missingSkills.slice(0, 2).join(', ')}` : ''}
                </span>
                <ScEligibilityBadge status={r.eligibilityStatus ?? null} className="mt-1 text-[11px]" />
                <ScPreferenceFit fit={r.preferenceFit} compact className="mt-1" />
                {r.dataSufficiency !== 'INSUFFICIENT' && (
                  <span className="mt-1.5 block h-1 w-full overflow-hidden rounded-full bg-sc-line">
                    <span className={`block h-full rounded-full ${scoreTone(r.overallScore ?? r.score).bar}`} style={{ width: `${Math.max(0, Math.min(100, r.overallScore ?? r.score))}%` }} />
                  </span>
                )}
              </span>
              <span className={`shrink-0 rounded-full px-2.5 py-1 ${r.dataSufficiency === 'INSUFFICIENT' ? 'bg-slate-100 text-slate-600' : scoreTone(r.overallScore ?? r.score).pill}`}>
                <ScMatchScore compact score={r.overallScore ?? r.score} sufficiency={r.dataSufficiency ?? null} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
    )}
    {show !== 'top' && adjacent.length > 0 && <AdjacentJobs items={adjacent} />}
    </>
  );
}

/**
 * "Cùng lĩnh vực, cần học thêm" (docs/demo-data/README.md §5, hướng A): jobs in the same domain as the student's
 * profile (e.g. Android → iOS, both Mobile Development) that are not in the top list. The % is the job's normal
 * OKF score, never boosted. Each card says what is missing and links to the learning roadmap.
 */
function AdjacentJobs({ items }: { items: AdjacentJob[] }) {
  return (
    <section className="mt-4 rounded-2xl border border-dashed border-sc-input-line/40 bg-white p-4 sm:p-5" aria-label="Cùng lĩnh vực, cần học thêm">
      <h2 className="flex items-center gap-2 text-[16px] font-bold text-sc-ink">
        <Compass className="h-4 w-4 text-sc-primary" aria-hidden="true" /> Cùng lĩnh vực, cần học thêm
      </h2>
      <p className="mt-1 text-[12px] text-sc-muted">
        Những việc này cùng lĩnh vực với hồ sơ của bạn nhưng còn thiếu kỹ năng bắt buộc. % là độ phù hợp hiện tại, không được cộng thêm.
      </p>
      <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {items.map((r) => (
          <li key={r.job.id} className="min-w-0 rounded-xl border border-sc-line p-3">
            <div className="flex items-start justify-between gap-3">
              <Link href={`/jobs/${r.job.id}`} className="min-w-0 hover:underline">
                <span className="block truncate text-[14px] font-semibold text-sc-ink">{r.job.title}</span>
                <span className="block truncate text-[12px] text-sc-muted">{r.job.companyName} · cùng lĩnh vực {r.sharedDomains.join(', ')}</span>
              </Link>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-[13px] font-bold ${scoreTone(r.score).pill}`}>{r.score}%</span>
            </div>
            <p className="mt-2 text-[12px] text-sc-ink">
              <span className="font-semibold text-sc-success-text">Đã có:</span> {r.matchedSkills.join(', ')}
            </p>
            <p className="mt-0.5 text-[12px] text-sc-ink">
              <span className="font-semibold text-sc-danger-text">Bạn còn thiếu:</span> {r.missingRequired.join(', ')}
            </p>
            <Link href="/roadmap" className="mt-2 inline-block text-[12px] font-semibold text-sc-primary hover:underline">Xem lộ trình học →</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Which sector(s) the suggestions come from (ADR-0008), and why: the CV's skills, or the profile's "Lĩnh vực". */
function SectorLine({ sectors, source }: { sectors: string[]; source: 'CV' | 'PROFILE' | null }) {
  return (
    <p className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px] text-sc-muted">
      <span>{source === 'PROFILE' ? 'Ngành theo Lĩnh vực trong hồ sơ:' : 'Ngành nhận ra từ CV:'}</span>
      {sectors.map((s) => (
        <Link key={s} href={`/jobs?sector=${encodeURIComponent(s)}`}
          className="rounded-full bg-sc-info-bg px-2.5 py-0.5 font-semibold text-sc-primary transition-colors hover:bg-sc-primary hover:text-white">
          {s}
        </Link>
      ))}
    </p>
  );
}
