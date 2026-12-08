'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Globe,
  Heart,
  MapPin,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { useAppliedJobIds, useBookmarkIds, useCvOptions, useJob, useJobs, useMatch, useToggleBookmark } from '../api/jobs-api';
import type { MatchResult } from '../types';
import { JOB_TYPE_LABEL, datasetName, formatSalary, displayLocation, jobDeadline, unlistText } from '../utils/format';
import { stripLegacyLevel } from '../utils/legacy-level';
import { ApplyDialog } from './apply-dialog';
import { useSessionRole } from '@/hooks/use-session-role';
import { useToast } from '@/components/feedback/toast';
import { MatchFeedback } from './match-feedback';
import { ScMatchBadge } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScChip } from '@/components/sc/chip';
import { ScFab } from '@/components/sc/fab';
import { ScDonut } from '@/components/sc/donut';
import {
  groupSkills, ScEligibilityBadge, ScMatchScore, ScBonusList, ScQualificationList, ScSkillGroups, SKILL_TONE, skillTone,
} from '@/components/sc/match-explanation';
import { ScPreferenceFit } from '@/components/sc/preference-fit';
import { GapAnswersPanel } from '@/features/profile/components/gap-answers-panel';
import { FigmaImage } from '@/components/ui/figma-image';
import { companyLogo, fitScale } from '@/config/figma-assets';
import { toneOf } from '@/utils/tone';
import { CompanyLogoImg } from '@/components/sc/logo';

/**
 * FE-1 — Job Detail theo UI Design Document v1.2, mục 2.1.11:
 * 1. "Quay lại danh sách"  2. Logo công ty (radius 8px)  3. Tên việc (h1)
 * 4. Meta "Công ty - Loại hình - Địa điểm"  5. Badge "93% Match"
 * 6. Nút "Ứng tuyển ngay"  7-9. Mô tả / Yêu cầu / Quyền lợi (bullet list)
 * 10. Thẻ "Độ phù hợp với bạn" (Kỹ năng, Kinh nghiệm)  11. Tag "Kỹ năng yêu cầu"
 * 12. Thẻ "Thông tin công ty"  13. "Việc làm tương tự" x2.
 * Dữ liệu thật: GET /jobs/:id, việc tương tự cùng ngành (GET /jobs?field), % phù hợp theo CV mới nhất
 * (GET /match — BE-3), ứng tuyển (POST /applications) và lưu tin (bookmark).
 */

function toLines(text: string | null | undefined): string[] {
  if (!text) return [];
  return stripLegacyLevel(unlistText(text))
    .split(/\r?\n|•|;/)
    .map((s) => s.replace(/^[-*\d.)\s]+/, '').trim())
    .filter(Boolean);
}

export function JobDetailView({ jobId }: { jobId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const role = useSessionRole();
  const isStudent = role === 'STUDENT';
  const job = useJob(jobId);
  const related = useJobs({ field: job.data?.field, size: 3 });
  const cvs = useCvOptions(isStudent);
  const latestCv = (cvs.data?.find((v) => v.parseStatus === 'PARSED') ?? cvs.data?.[0])?.versionId;
  const match = useMatch(latestCv, jobId);
  const bookmarks = useBookmarkIds(isStudent);
  const appliedJobs = useAppliedJobIds(isStudent);
  const toggleBookmark = useToggleBookmark();
  const [applyOpen, setApplyOpen] = useState(false);

  if (job.isPending) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6">
        <div className="h-64 animate-pulse rounded-2xl border border-sc-line bg-white" />
      </div>
    );
  }

  if (job.isError || !job.data) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6">
        <div className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-[8px] border border-dashed border-sc-line bg-white p-8 text-center">
          <AlertCircle className="h-8 w-8 text-sc-danger-text" strokeWidth={1.5} />
          <p className="text-[15px] font-bold text-sc-ink">Không tải được chi tiết việc làm</p>
          <p className="text-xs text-sc-muted">Máy chủ chưa phản hồi (backend Core cổng 3001 chưa chạy?).</p>
          <ScButton variant="outline" onClick={() => job.refetch()} leftIcon={<RefreshCw className="h-4 w-4" />}>
            Thử lại
          </ScButton>
          <Link href="/jobs" className="text-[13px] text-sc-muted underline hover:text-sc-primary">
            Quay lại danh sách
          </Link>
        </div>
      </div>
    );
  }

  const data = job.data;
  const score = match.data?.status === 'SUCCESS' ? match.data.displayScore : null;
  const saved = bookmarks.data?.includes(data.id) ?? false;
  const hasApplied = appliedJobs.data?.includes(data.id) ?? false;
  const loginHref = `/login?next=${encodeURIComponent(pathname)}`;

  function startApply() {
    if (!isStudent) return router.push(loginHref);
    if (hasApplied) return;
    setApplyOpen(true);
  }

  function toggleSave() {
    if (!isStudent) return router.push(loginHref);
    toggleBookmark.mutate(
      { jobId: data.id, saved },
      {
        onSuccess: () => toast(saved ? 'Đã bỏ lưu việc làm.' : 'Đã lưu việc làm.', 'success'),
        onError: (e) => toast(e.message, 'danger'),
      },
    );
  }
  const skills = data.skills.map((s) => s.skill.canonicalName);
  const otherJobs = (related.data?.items ?? []).filter((j) => j.id !== data.id).slice(0, 3);
  // okf-2: the status of each job skill for this CV (verified, stated but unverified, related, no evidence...).
  const skillItems = new Map(
    (match.data?.status === 'SUCCESS' ? match.data.criteria?.find((c) => c.criterion === 'skills')?.items ?? [] : [])
      .map((i) => [(i.skill ?? '').toLowerCase(), i]),
  );
  const sections = [
    { title: 'Mô tả công việc', lines: toLines(data.description) },
    { title: 'Yêu cầu ứng viên', lines: toLines(data.requirements) },
    { title: 'Quyền lợi', lines: toLines(data.benefits) },
  ].filter((sec) => sec.lines.length > 0);
  const deadline = jobDeadline(data.expiresAt);
  const facts = [
    formatSalary(data),
    data.isRemote ? 'Remote' : displayLocation(data.location) || 'Việt Nam',
    data.experienceMonths ? `${Math.round(data.experienceMonths / 12) || '<1'} năm kinh nghiệm` : null,
    JOB_TYPE_LABEL[data.jobType],
  ].filter((f): f is string => Boolean(f));

  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-24 pt-6 sm:px-6">
      <Link href="/jobs" className="inline-flex items-center gap-1.5 text-[13px] text-sc-muted transition-colors hover:text-sc-primary">
        <ArrowLeft className="h-3.5 w-3.5" /> Quay lại danh sách
      </Link>

      {/* Đầu trang: logo, tên việc, thông tin chính, Lưu tin / Ứng tuyển ngay */}
      <ScCard className="mt-4 p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <CompanyLogo name={data.company.name} logoUrl={data.company.logoUrl} box={96} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-[24px] font-bold text-sc-title">{data.title}</h1>
              {score != null && <ScMatchBadge score={score} suffix="phù hợp" />}
            </div>
            <p className="mt-1 flex flex-wrap gap-x-6 gap-y-1 text-[14px] text-sc-muted">
              <span>{data.company.name}</span>
              {data.publishedAt && <span>{data.origin === 'DATASET' ? 'Nhập vào SCIP' : 'Đăng'} {new Date(data.publishedAt).toLocaleDateString('vi-VN')}</span>}
              {deadline && (
                <span className={deadline.daysLeft <= 3 ? 'font-semibold text-sc-danger-text' : undefined}>
                  Hạn nộp: hết ngày {deadline.lastDay}{deadline.daysLeft <= 3 ? ` (${deadline.label.toLowerCase()})` : ''}
                </span>
              )}
            </p>
            {data.origin === 'DATASET' && (
              <p className="mt-2 rounded-lg bg-sc-info-bg px-3 py-2 text-[12px] text-sc-title">
                Nguồn: bộ dữ liệu công khai <b>{datasetName(data.sourceName)}</b>
                {data.sourceRow != null && <> · bản ghi số <b>{data.sourceRow}</b> trong tệp gốc</>}.
                {' '}Bộ dữ liệu không công bố tên doanh nghiệp nên tin chỉ dùng để so khớp kỹ năng và xem nhu cầu thị trường; không ứng tuyển qua SCIP.
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {facts.map((f, i) => (
                <span key={f} className="inline-flex items-center gap-1 rounded-full bg-sc-info-bg px-3 py-1 text-[12px] font-semibold text-sc-primary">
                  {i === 1 && <MapPin className="h-3 w-3" aria-hidden="true" />}
                  {f}
                </span>
              ))}
            </div>
          </div>
          <div className="flex shrink-0 gap-2.5">
            <ScButton variant="outline" onClick={toggleSave} aria-pressed={saved} leftIcon={<Heart className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} />}>
              {saved ? 'Đã lưu' : 'Lưu tin'}
            </ScButton>
            {data.origin === 'DATASET' ? (
              data.sourceUrl ? (
                <a href={data.sourceUrl} target="_blank" rel="noreferrer noopener"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sc-primary px-4 py-2 text-[14px] font-semibold text-sc-primary hover:bg-sc-info-bg">
                  {data.sourceRow != null ? 'Mở bản ghi gốc' : 'Xem nguồn dữ liệu'} <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              ) : null
            ) : (
              <ScButton variant="primary" onClick={startApply} disabled={hasApplied || (isStudent && appliedJobs.isPending)}>
                {hasApplied ? 'Đã ứng tuyển' : isStudent && appliedJobs.isPending ? 'Đang kiểm tra…' : 'Ứng tuyển ngay'}
              </ScButton>
            )}
          </div>
        </div>
      </ScCard>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          {sections.length > 0 && (
            <ScCard className="space-y-6 p-6">
              {sections.map((sec) => (
                <section key={sec.title}>
                  <h2 className="text-[18px] font-bold text-sc-primary">{sec.title}</h2>
                  <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-[14px] leading-relaxed text-sc-ink marker:text-sc-muted">
                    {sec.lines.map((line, i) => <li key={`${sec.title}-${i}`}>{line}</li>)}
                  </ul>
                </section>
              ))}
            </ScCard>
          )}

          {skills.length > 0 && (
            <ScCard className="p-6">
              <h2 className="text-[18px] font-bold text-sc-primary">Kỹ năng yêu cầu</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {skills.map((name) => {
                  const item = skillItems.get(name.toLowerCase());
                  if (!item) return <ScChip key={name} label={name} selected />;
                  return (
                    <span key={name} className={`rounded-full border px-3 py-1 text-[12px] font-medium ${SKILL_TONE[skillTone(item)].pill}`}>
                      {name}{item.requirement === 'REQUIRED' ? ' *' : ''}
                    </span>
                  );
                })}
              </div>
              {skillItems.size > 0 && (
                <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-sc-muted">
                  <span>* bắt buộc</span>
                  {(['MATCHED', 'RELATED', 'MISSING'] as const).map((t) => (
                    <span key={t} className="inline-flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${SKILL_TONE[t].dot}`} />{SKILL_TONE[t].title}</span>
                  ))}
                </p>
              )}
            </ScCard>
          )}

          {data.origin !== 'DATASET' && <ApplySteps hasApplied={hasApplied} />}
        </div>

        <aside className="space-y-6">
          <ScCard className="p-6">
            <h2 className="text-[18px] font-bold text-sc-primary">Độ phù hợp với hồ sơ của bạn</h2>
            <MatchPanel jobId={data.id} isStudent={isStudent} hasCv={Boolean(latestCv)} cvLoading={cvs.isPending && isStudent} match={match.data} matchError={match.error?.message} requiredCount={skills.length} />
            <ScButton variant="outline" fullWidth href="/roadmap" className="mt-5">Xem lộ trình học</ScButton>
            {isStudent && latestCv && <ScButton variant="outline" fullWidth href={`/career?tab=simulate&jobId=${data.id}`} className="mt-2">Mô phỏng nếu học thêm kỹ năng</ScButton>}
          </ScCard>

          <ScCard className="p-6">
            <h2 className="text-[18px] font-bold text-sc-primary">Thông tin công ty</h2>
            <div className="mt-3 space-y-2 text-[14px] text-sc-ink">
              <p>{[data.company.name, data.company.industry].filter(Boolean).join(' · ')}</p>
              {data.company.location && (
                <p className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 shrink-0 text-sc-primary" strokeWidth={1.8} aria-hidden="true" />
                  {data.company.location}
                </p>
              )}
              {data.company.website && (
                <a href={data.company.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-sc-primary hover:underline">
                  <Globe className="h-4 w-4" aria-hidden="true" /> Website <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
              {data.company.description && <p className="pt-1 text-[13px] leading-relaxed text-sc-muted">{data.company.description}</p>}
            </div>
          </ScCard>

          {otherJobs.length > 0 && (
            <ScCard className="p-6">
              <h2 className="text-[18px] font-bold text-sc-primary">Việc làm tương tự</h2>
              <ul className="mt-2 divide-y divide-sc-line">
                {otherJobs.map((j) => (
                  <li key={j.id}>
                    <Link href={`/jobs/${j.id}`} className="group flex items-center gap-4 py-3">
                      <CompanyLogo name={j.company.name} logoUrl={j.company.logoUrl} box={56} />
                      <span className="min-w-0">
                        <span className="block truncate text-[15px] font-bold text-sc-title group-hover:underline">{j.title}</span>
                        <span className="block truncate text-[12px] text-sc-muted">{j.company.name} · {formatSalary(j)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </ScCard>
          )}
        </aside>
      </div>

      <ApplyDialog jobId={data.id} jobTitle={data.title} open={applyOpen} onClose={() => setApplyOpen(false)} />
      <ScFab />
    </div>
  );
}

/** Application flow, from the status machine in BUSINESS_RULES §applications (SUBMITTED → … → ACCEPTED/REJECTED). */
const APPLY_STEPS = [
  { title: 'Nộp đơn', text: 'Chọn một bản CV của bạn và gửi đơn. Mỗi tin chỉ nộp một lần.' },
  { title: 'Nhà tuyển dụng xem xét', text: 'HR xem hồ sơ cùng độ phù hợp kỹ năng của bạn.' },
  { title: 'Phỏng vấn', text: 'Nếu phù hợp, bạn nhận lời mời phỏng vấn qua thông báo.' },
  { title: 'Kết quả', text: 'Trúng tuyển hoặc chưa phù hợp. Bạn được báo ngay khi có kết quả.' },
];

function ApplySteps({ hasApplied }: { hasApplied: boolean }) {
  return (
    <ScCard className="p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[18px] font-bold text-sc-primary">Quy trình ứng tuyển</h2>
        {hasApplied && (
          <Link href="/applications" className="text-[13px] font-semibold text-sc-primary hover:underline">Theo dõi đơn của bạn</Link>
        )}
      </div>
      <ol className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {APPLY_STEPS.map((s, i) => (
          <li key={s.title} className="flex gap-3">
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${
              hasApplied && i === 0 ? 'bg-sc-success-bg text-sc-success-text' : 'bg-sc-surface text-sc-primary'}`}>
              {hasApplied && i === 0 ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : i + 1}
            </span>
            <span>
              <span className="block text-[14px] font-semibold text-sc-title">{s.title}</span>
              <span className="block text-[13px] leading-relaxed text-sc-muted">{s.text}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-[12px] text-sc-muted">Bạn có thể rút đơn khi đơn còn ở bước nộp hoặc đang xem xét.</p>
    </ScCard>
  );
}

/** The company's own logo, else a Figma logo when the name matches one, else its initials. */
function CompanyLogo({ name, logoUrl, box }: { name: string; logoUrl?: string | null; box: number }) {
  const figma = logoUrl ? null : companyLogo(name);
  const abbr = name.split(' ').slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'SC';
  return (
    <span className="flex shrink-0 items-center justify-center" style={{ width: box, height: box * 0.75 }}>
      {figma ? (
        <FigmaImage image={figma} scale={fitScale(figma, box, box * 0.75)} />
      ) : logoUrl ? (
        <CompanyLogoImg src={logoUrl} alt="" className="h-full w-full" />
      ) : (
        <span className={`flex h-full w-full items-center justify-center rounded-xl font-bold ${toneOf(name)}`} style={{ fontSize: box / 4 }}>
          {abbr}
        </span>
      )}
    </span>
  );
}

function MatchPanel({
  isStudent,
  hasCv,
  cvLoading,
  match,
  matchError,
  requiredCount,
  jobId,
}: {
  jobId: string;
  isStudent: boolean;
  hasCv: boolean;
  cvLoading: boolean;
  match: MatchResult | undefined;
  matchError: string | undefined;
  requiredCount: number;
}) {
  if (!isStudent) {
    return <p className="mt-3 text-[13px] text-sc-muted">Đăng nhập bằng tài khoản ứng viên và tải CV để xem % phù hợp.</p>;
  }
  if (cvLoading) return <p className="mt-3 text-[13px] text-sc-muted">Đang tải CV…</p>;
  if (!hasCv) {
    return (
      <p className="mt-3 text-[13px] text-sc-muted">
        Bạn chưa có CV.{' '}
        <Link href="/student/cv" className="font-semibold text-sc-primary underline">
          Tải CV lên
        </Link>{' '}
        để AI tính độ phù hợp.
      </p>
    );
  }
  if (matchError) return <p className="mt-3 text-[13px] text-sc-danger-text">{matchError}</p>;
  if (!match) return <p className="mt-3 text-[13px] text-sc-muted">Đang tính độ phù hợp…</p>;
  if (match.status !== 'SUCCESS') {
    return (
      <p className="mt-3 text-[13px] text-sc-muted">
        {match.status === 'PROCESSING' ? 'CV đang được phân tích, điểm sẽ hiện khi xong…' : match.message ?? 'Chưa tính được độ phù hợp cho tin này.'}
      </p>
    );
  }
  if (match.criteria?.length) return <MatchExplanationPanel match={match} jobId={jobId} />;
  // Older AI Service (okf-1): keep the previous view.
  return (
    <div className="mt-4 space-y-4">
      <div className="flex items-center gap-4">
        <ScDonut value={match.displayScore} size={84} strokeWidth={10} />
        <p className="text-[13px] leading-relaxed text-sc-muted">
          Khớp {match.matchedSkills.length}/{requiredCount || match.matchedSkills.length + match.missingSkills.length} kỹ năng yêu cầu.
          {match.missingSkills.length > 0 && ` Học thêm ${match.missingSkills.slice(0, 3).join(', ')} để tăng độ phù hợp.`}
        </p>
      </div>
      <p className="text-[12px] text-sc-chip-text">{match.label ?? 'Gợi ý của AI — chỉ để tham khảo.'}</p>
    </div>
  );
}

type SuccessMatch = Extract<MatchResult, { status: 'SUCCESS' }>;

/** One score, skills in three colour groups, degree / licence requirements apart (MASTER PROMPT ADDENDUM §9). */
function MatchExplanationPanel({ match, jobId }: { match: SuccessMatch; jobId: string }) {
  const groups = groupSkills(match.criteria);
  return (
    <div className="mt-4 space-y-4">
      <ScMatchScore score={match.overallScore ?? match.displayScore} sufficiency={match.dataSufficiency ?? null} />
      <div className="space-y-1.5">
        <ScEligibilityBadge status={match.eligibilityStatus ?? null} />
        {(match.eligibilityReasons ?? []).map((r) => <p key={r} className="text-[12px] text-sc-ink">{r}</p>)}
      </div>
      <ScSkillGroups groups={groups} />
      <ScQualificationList criteria={match.criteria} />
      <ScBonusList bonus={match.bonus} />
      <GapAnswersPanel criteria={match.criteria} />
      {match.preferenceFit && (
        <div className="space-y-1.5 border-t border-sc-line pt-3">
          <p className="text-[12px] font-semibold text-sc-ink">So với nguyện vọng của bạn <span className="font-normal text-sc-muted">(không tính vào điểm)</span></p>
          <ScPreferenceFit fit={match.preferenceFit} />
        </div>
      )}
      <MatchFeedback jobId={jobId} />
      <p className="text-[12px] text-sc-chip-text">{match.label ?? 'Gợi ý của AI — chỉ để tham khảo.'} Quyết định tuyển dụng do nhà tuyển dụng đưa ra.</p>
    </div>
  );
}

