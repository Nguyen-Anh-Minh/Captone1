'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { Award, BadgeCheck, Briefcase, FileUp, FolderGit2, GraduationCap, Languages, Loader2, Sparkles, UserRound, Users } from 'lucide-react';
import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { ScCard } from '@/components/sc/card';
import { useCvHighlights } from '../api/profile-api';
import type { CvHighlights } from '../types';
import { joinWrappedLines, regroupExperience } from '../utils/cv-lines';

/**
 * Main column of the profile: what the CURRENT CV says, one card per section (about, projects, experience,
 * education, achievements, certificates…), like a professional profile page. Education, experience and certificates can be corrected on /student/profile/cv-review; the rest changes only
 * when a new CV is analysed; deleting the CV removes it.
 */
export function CvHighlightsColumn({ cvVersionId, ownSummary }: { cvVersionId: string | null; ownSummary: string | null }) {
  const query = useCvHighlights(cvVersionId);

  if (cvVersionId === null) {
    return (
      <ScCard className="flex flex-col items-center gap-3 p-10 text-center">
        <FileUp className="h-8 w-8 text-sc-primary" strokeWidth={1.6} aria-hidden="true" />
        <p className="text-[16px] font-bold text-sc-ink">Chưa có CV đã phân tích</p>
        <p className="max-w-md text-[14px] text-sc-muted">
          Tải CV lên để hồ sơ tự hiện dự án, kinh nghiệm, học vấn, thành tích và chứng chỉ của bạn.
        </p>
        <Link href="/student/cv" className="mt-1 inline-flex h-10 items-center rounded-[10px] bg-sc-primary px-5 text-[14px] font-semibold text-white hover:bg-sc-primary-hover">
          Tải CV
        </Link>
      </ScCard>
    );
  }
  if (query.isPending) {
    return (
      <ScCard className="p-6">
        <LoadingSkeleton rows={3} />
      </ScCard>
    );
  }
  if (query.isError) return <ErrorState title="Chưa đọc được thông tin từ CV" message={query.error.message} onRetry={() => query.refetch()} />;
  if (!query.data.highlights) return <ScCard className="p-6 text-[14px] text-sc-muted">CV đang được phân tích, vui lòng quay lại sau.</ScCard>;
  // ONE element: this column is a single cell of the profile grid. A fragment made each child its own grid cell
  // (review bar alone in the main column, the cards pushed into the sidebar column, the sidebar onto a new row).
  return (
    <div className="min-w-0">
      {query.data.status === 'PENDING' && (
        <p className="mb-4 flex items-center gap-2 rounded-xl bg-sc-info-bg px-4 py-2.5 text-[13px] text-sc-primary" role="status">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          AI đang sắp xếp lại nội dung CV ở nền; bản tóm tắt bên dưới sẽ tự cập nhật khi xong.
        </p>
      )}
      <ReviewBar confirmedAt={query.data.confirmedAt ?? null} />
      <HighlightsCards h={query.data.highlights} ownSummary={ownSummary} />
    </div>
  );
}

/** Whether education / experience / certificates shown are the student's confirmed copy or the AI reading. */
function ReviewBar({ confirmedAt }: { confirmedAt: string | null }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sc-line bg-white px-4 py-2.5 text-[13px]">
      {confirmedAt ? (
        <span className="flex items-center gap-1.5 font-medium text-sc-success-text">
          <BadgeCheck className="h-4 w-4" aria-hidden="true" />
          Học vấn, kinh nghiệm, chứng chỉ đã được bạn xác nhận ({new Date(confirmedAt).toLocaleDateString('vi-VN')})
        </span>
      ) : (
        <span className="flex items-center gap-1.5 text-sc-muted">
          <Sparkles className="h-4 w-4 text-sc-primary" aria-hidden="true" />
          Dữ liệu do AI đọc từ CV, chưa được bạn xác nhận
        </span>
      )}
      <Link href="/student/profile/cv-review" className="font-semibold text-sc-primary hover:underline">Xem lại &amp; sửa</Link>
    </div>
  );
}

function HighlightsCards({ h: shown, ownSummary }: { h: CvHighlights; ownSummary: string | null }) {
  // Line-by-line reading (AI layout off): regroup wrapped lines for display only, words unchanged (utils/cv-lines.ts).
  const h: CvHighlights = shown.source === 'RULES'
    ? { ...shown, experience: regroupExperience(shown.experience), achievements: joinWrappedLines(shown.achievements),
      activities: joinWrappedLines(shown.activities) }
    : shown;
  const about = ownSummary || h.summary;
  return (
    <div className="space-y-5">
      {about && (
        <Section icon={<UserRound className="h-[18px] w-[18px]" />} title="Giới thiệu">
          <p className="whitespace-pre-line text-[14px] leading-relaxed text-sc-ink">{about}</p>
        </Section>
      )}

      {h.projects.length > 0 && (
        <Section icon={<FolderGit2 className="h-[18px] w-[18px]" />} title="Dự án thực tế" count={h.projects.length}>
          <ul className="divide-y divide-sc-line">
            {h.projects.map((p) => (
              <li key={p.name} className="py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <p className="text-[15px] font-bold text-sc-title">{p.name}</p>
                  {p.period && <p className="text-[12px] text-sc-muted">{p.period}</p>}
                </div>
                {p.role && <p className="text-[13px] text-sc-muted">{p.role}</p>}
                {p.description && <p className="mt-1.5 text-[14px] leading-relaxed text-sc-ink">{p.description}</p>}
                {p.technologies.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {p.technologies.map((t) => <span key={t} className="rounded-md bg-sc-info-bg px-2 py-0.5 text-[12px] font-medium text-sc-primary">{t}</span>)}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {h.experience.length > 0 && (
        <Section icon={<Briefcase className="h-[18px] w-[18px]" />} title="Kinh nghiệm" count={h.experience.length}>
          <ol className="relative space-y-5 border-l border-sc-line pl-5">
            {h.experience.map((x, i) => (
              <li key={`${i}-${x.role}`} className="relative">
                <span className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-sc-primary" aria-hidden="true" />
                <p className="text-[15px] font-bold text-sc-ink">{x.role}</p>
                <p className="text-[13px] text-sc-muted">{[x.organization, x.period].filter(Boolean).join(' · ')}</p>
                {x.highlights.length > 0 && (
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[14px] text-sc-ink marker:text-sc-chip-text">
                    {x.highlights.map((t) => <li key={t}>{t}</li>)}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        </Section>
      )}

      {(h.gpa || h.education.length > 0) && (
        <Section icon={<GraduationCap className="h-[18px] w-[18px]" />} title="Học vấn">
          <ul className="space-y-3">
            {h.education.map((e) => (
              <li key={`${e.school}-${e.period}`} className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[15px] font-bold text-sc-ink">{e.school}</p>
                  <p className="text-[13px] text-sc-muted">{[e.degree, e.period].filter(Boolean).join(' · ')}</p>
                </div>
                {(e.gpa || h.gpa) && (
                  <span className="shrink-0 rounded-full bg-sc-success-bg px-3 py-1 text-[12px] font-semibold text-sc-success-text">GPA {e.gpa ?? h.gpa}</span>
                )}
              </li>
            ))}
            {h.education.length === 0 && h.gpa && <li className="text-[14px] text-sc-ink">GPA {h.gpa}</li>}
          </ul>
        </Section>
      )}

      {(h.achievements.length > 0 || h.certifications.length > 0) && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {h.achievements.length > 0 && (
            <Section icon={<Award className="h-[18px] w-[18px]" />} title="Thành tích & giải thưởng">
              <BulletList items={h.achievements} />
            </Section>
          )}
          {h.certifications.length > 0 && (
            <Section icon={<BadgeCheck className="h-[18px] w-[18px]" />} title="Chứng chỉ">
              <BulletList items={h.certifications.map((c) => [c.name, c.issuer, c.year].filter(Boolean).join(' · '))} />
            </Section>
          )}
        </div>
      )}

      {(h.activities.length > 0 || h.languages.length > 0) && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {h.activities.length > 0 && (
            <Section icon={<Users className="h-[18px] w-[18px]" />} title="Hoạt động">
              <BulletList items={h.activities} />
            </Section>
          )}
          {h.languages.length > 0 && (
            <Section icon={<Languages className="h-[18px] w-[18px]" />} title="Ngoại ngữ">
              <div className="flex flex-wrap gap-2">
                {h.languages.map((l) => <span key={l} className="rounded-full border border-sc-line px-3 py-1 text-[13px] text-sc-ink">{l}</span>)}
              </div>
            </Section>
          )}
        </div>
      )}

      <p className="flex items-center gap-1.5 px-1 text-[12px] text-sc-muted">
        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
        {h.source === 'AI'
          ? 'Thông tin quét tự động từ CV hiện tại: AI sắp xếp lại nội dung CV, không thêm thông tin mới. Hãy kiểm tra lại với CV gốc.'
          : 'Thông tin trích theo từng dòng của CV hiện tại (thông tin liên hệ và người tham chiếu được ẩn).'}
      </p>
    </div>
  );
}

function Section({ icon, title, count, children }: { icon: ReactNode; title: string; count?: number; children: ReactNode }) {
  return (
    <ScCard className="p-6">
      <h2 className="mb-4 flex items-center gap-2 text-[18px] font-bold text-sc-primary">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sc-info-bg text-sc-primary" aria-hidden="true">{icon}</span>
        {title}
        {count !== undefined && <span className="text-[14px] font-medium text-sc-muted">({count})</span>}
      </h2>
      {children}
    </ScCard>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1 pl-4 text-[14px] text-sc-ink marker:text-sc-chip-text">
      {items.map((a) => <li key={a}>{a}</li>)}
    </ul>
  );
}
