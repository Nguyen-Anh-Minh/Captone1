'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  Building2,
  CheckCircle2,
  ExternalLink,
  Globe,
  Heart,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { useAppliedJobIds, useBookmarkIds, useCvOptions, useJob, useJobs, useMatch, useToggleBookmark } from '../api/jobs-api';
import type { MatchResult } from '../types';
import { JOB_TYPE_LABEL, formatSalary } from '../utils/format';
import { ApplyDialog } from './apply-dialog';
import { useSessionRole } from '@/hooks/use-session-role';
import { useToast } from '@/components/feedback/toast';
import { ScBadge, ScMatchBadge } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScChip } from '@/components/sc/chip';
import { ScFab } from '@/components/sc/fab';
import { ScProgress } from '@/components/sc/progress';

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
  return text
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
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="h-64 animate-pulse rounded-[8px] border border-sc-line bg-slate-100" />
      </div>
    );
  }

  if (job.isError || !job.data) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-[8px] border border-dashed border-sc-line bg-white p-8 text-center">
          <AlertCircle className="h-8 w-8 text-sc-danger-text" strokeWidth={1.5} />
          <p className="text-sm font-bold text-sc-ink">Không tải được chi tiết việc làm</p>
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
  const companyAbbr = data.company.name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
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
  const otherJobs = (related.data?.items ?? []).filter((j) => j.id !== data.id).slice(0, 2);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* 1. Quay lại */}
      <Link
        href="/jobs"
        className="inline-flex items-center gap-1.5 text-[13px] text-sc-muted transition-colors hover:text-sc-primary"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Quay lại danh sách
      </Link>

      <div className="mt-4 grid grid-cols-1 gap-8 lg:grid-cols-[1fr_320px]">
        {/* Cột trái */}
        <div className="space-y-6">
          {/* Đầu trang việc làm */}
          <ScCard className="p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[8px] bg-sc-surface text-lg font-extrabold text-sc-primary">
                {companyAbbr || 'SC'}
              </span>
              <div className="min-w-0 flex-1">
                <h1 className="text-2xl font-extrabold text-sc-ink">{data.title}</h1>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm text-sc-muted">
                  <span>{data.company.name}</span>
                  <span aria-hidden>-</span>
                  <span>{JOB_TYPE_LABEL[data.jobType]}</span>
                  <span aria-hidden>-</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> {data.isRemote ? 'Remote' : data.location || 'Việt Nam'}
                  </span>
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {score != null && <ScMatchBadge score={score} />}
                  <ScBadge kind="neutral" icon={null}>
                    {formatSalary(data)}
                  </ScBadge>
                  {data.publishedAt && (
                    <ScBadge kind="neutral" icon={null}>
                      Đăng {new Date(data.publishedAt).toLocaleDateString('vi-VN')}
                    </ScBadge>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 gap-2">
                <ScButton variant="outline" onClick={toggleSave} aria-pressed={saved} leftIcon={<Heart className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} />}>
                  {saved ? 'Đã lưu' : 'Lưu'}
                </ScButton>
                <ScButton variant="primary" onClick={startApply} disabled={hasApplied || (isStudent && appliedJobs.isPending)}>
                  {hasApplied ? 'Đã ứng tuyển' : isStudent && appliedJobs.isPending ? 'Đang kiểm tra…' : 'Ứng tuyển ngay'}
                </ScButton>
              </div>
            </div>
          </ScCard>

          {/* 7-9. Mô tả / Yêu cầu / Quyền lợi */}
          {[
            { title: 'Mô tả công việc', lines: toLines(data.description) },
            { title: 'Yêu cầu công việc', lines: toLines(data.requirements) },
            { title: 'Quyền lợi', lines: toLines(data.benefits) },
          ]
            .filter((sec) => sec.lines.length > 0)
            .map((sec) => (
              <ScCard key={sec.title} className="p-5 sm:p-6">
                <h3 className="text-base font-bold text-sc-ink">{sec.title}</h3>
                <ul className="mt-3 space-y-2">
                  {sec.lines.map((line, i) => (
                    <li key={`${sec.title}-${i}`} className="flex items-start gap-2 text-sm leading-relaxed text-sc-ink">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sc-primary" strokeWidth={1.8} />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </ScCard>
            ))}

          {/* 11. Kỹ năng yêu cầu */}
          {skills.length > 0 && (
            <ScCard className="p-5 sm:p-6">
              <h3 className="text-base font-bold text-sc-ink">Kỹ năng yêu cầu</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {skills.map((s) => (
                  <ScChip key={s} label={s} selected />
                ))}
              </div>
            </ScCard>
          )}
        </div>

        {/* Cột phải */}
        <aside className="space-y-4 lg:sticky lg:top-36 lg:self-start">
          {/* 10. Độ phù hợp với bạn — GET /match theo CV mới nhất */}
          <ScCard className="p-5">
            <h3 className="text-sm font-bold text-sc-ink">Độ phù hợp với bạn</h3>
            <MatchPanel isStudent={isStudent} hasCv={Boolean(latestCv)} cvLoading={cvs.isPending && isStudent} match={match.data} matchError={match.error?.message} />
          </ScCard>

          {/* 12. Thông tin công ty */}
          <ScCard className="p-5">
            <h3 className="text-sm font-bold text-sc-ink">Thông tin công ty</h3>
            <div className="mt-3 space-y-2.5 text-[13px] text-sc-ink">
              <p className="flex items-center gap-2">
                <Building2 className="h-4 w-4 shrink-0 text-sc-muted" strokeWidth={1.7} />
                {data.company.name}
              </p>
              {data.company.industry && (
                <p className="flex items-center gap-2">
                  <Briefcase className="h-4 w-4 shrink-0 text-sc-muted" strokeWidth={1.7} />
                  {data.company.industry}
                </p>
              )}
              {data.company.location && (
                <p className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 shrink-0 text-sc-muted" strokeWidth={1.7} />
                  {data.company.location}
                </p>
              )}
              {data.company.website && (
                <p className="flex items-center gap-2">
                  <Globe className="h-4 w-4 shrink-0 text-sc-muted" strokeWidth={1.7} />
                  <a
                    href={data.company.website}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-sc-primary hover:underline"
                  >
                    Website <ExternalLink className="h-3 w-3" />
                  </a>
                </p>
              )}
              {data.company.description && (
                <p className="pt-1 text-xs leading-relaxed text-sc-muted">{data.company.description}</p>
              )}
            </div>
          </ScCard>
        </aside>
      </div>

      {/* 13. Việc làm tương tự */}
      {otherJobs.length > 0 && (
        <section className="mt-10">
          <h3 className="text-base font-bold text-sc-ink">Việc làm tương tự</h3>
          <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {otherJobs.map((j) => {
              const abbr = j.company.name
                .split(' ')
                .slice(0, 2)
                .map((w) => w[0])
                .join('')
                .toUpperCase();
              return (
                <Link
                  key={j.id}
                  href={`/jobs/${j.id}`}
                  className="flex items-start justify-between gap-3 rounded-[8px] border border-sc-line bg-white p-4 transition-shadow hover:shadow-[0_4px_16px_rgba(21,49,120,0.10)]"
                >
                  <span className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-sc-surface text-[11px] font-extrabold text-sc-primary">
                      {abbr || 'SC'}
                    </span>
                    <span>
                      <span className="block text-sm font-bold text-sc-ink">{j.title}</span>
                      <span className="block text-xs text-sc-muted">{j.company.name}</span>
                      <span className="mt-1 block text-xs font-semibold text-sc-primary">{formatSalary(j)}</span>
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <ApplyDialog jobId={data.id} jobTitle={data.title} open={applyOpen} onClose={() => setApplyOpen(false)} />
      <ScFab />
    </div>
  );
}

function MatchPanel({
  isStudent,
  hasCv,
  cvLoading,
  match,
  matchError,
}: {
  isStudent: boolean;
  hasCv: boolean;
  cvLoading: boolean;
  match: MatchResult | undefined;
  matchError: string | undefined;
}) {
  if (!isStudent) {
    return <p className="mt-3 text-xs text-sc-muted">Đăng nhập bằng tài khoản ứng viên và tải CV để xem % phù hợp.</p>;
  }
  if (cvLoading) return <p className="mt-3 text-xs text-sc-muted">Đang tải CV…</p>;
  if (!hasCv) {
    return (
      <p className="mt-3 text-xs text-sc-muted">
        Bạn chưa có CV.{' '}
        <Link href="/student/cv" className="font-semibold text-sc-primary underline">
          Tải CV lên
        </Link>{' '}
        để AI tính độ phù hợp.
      </p>
    );
  }
  if (matchError) return <p className="mt-3 text-xs text-sc-danger-text">{matchError}</p>;
  if (!match) return <p className="mt-3 text-xs text-sc-muted">Đang tính độ phù hợp…</p>;
  if (match.status !== 'SUCCESS') {
    return (
      <p className="mt-3 text-xs text-sc-muted">
        {match.status === 'PROCESSING' ? 'CV đang được phân tích, điểm sẽ hiện khi xong…' : match.message ?? 'Chưa tính được độ phù hợp cho tin này.'}
      </p>
    );
  }
  return (
    <div className="mt-4 space-y-4">
      <div>
        <div className="mb-1 flex items-center justify-between text-xs">
          <span className="font-medium text-sc-ink">Điểm phù hợp (AI)</span>
          <span className="font-bold text-sc-primary">{match.displayScore}%</span>
        </div>
        <ScProgress value={match.displayScore} />
      </div>
      {match.matchedSkills.length > 0 && (
        <div>
          <p className="text-xs font-medium text-sc-ink">Kỹ năng khớp</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {match.matchedSkills.map((s) => (
              <ScBadge key={s} kind="success" icon={null}>
                {s}
              </ScBadge>
            ))}
          </div>
        </div>
      )}
      {match.missingSkills.length > 0 && (
        <div>
          <p className="text-xs font-medium text-sc-ink">Kỹ năng còn thiếu</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {match.missingSkills.map((s) => (
              <ScBadge key={s} kind="error" icon={null}>
                {s}
              </ScBadge>
            ))}
          </div>
          <Link href="/roadmap" className="mt-2 inline-block text-xs font-semibold text-sc-primary underline">
            Xem lộ trình học
          </Link>
        </div>
      )}
      <p className="text-[11px] text-sc-muted">{match.label ?? 'Gợi ý của AI — chỉ để tham khảo.'}</p>
    </div>
  );
}
