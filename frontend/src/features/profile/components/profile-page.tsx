'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Check, ChevronDown, Circle, CircleCheck, FileText, GraduationCap, MapPin, Pencil, Target } from 'lucide-react';
import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScDonut } from '@/components/sc/donut';
import { FIGMA } from '@/config/figma-assets';
import { useCvHighlights, useMyProfile } from '../api/profile-api';
import { CAREER_LEVEL_LABEL, EMPLOYMENT_TYPE_LABEL, type StudentProfile } from '../types';
import { CvHighlightsColumn } from './cv-highlights-section';
import { ProfileForm } from './profile-form';
import { SkillsSection } from './skills-section';

export interface ProfileIdentity {
  name: string;
  email?: string | null;
}

/**
 * Hồ sơ laid out like a professional profile page:
 * a header card (cover, avatar, name, goal, school/GPA, completeness, actions), then the CV content in the main
 * column and the short, actionable blocks (completeness checklist, career goals, skills, current CV) in a sidebar.
 */
export function ProfilePage({ hasParsedCv, sourceVersionId, identity, skillExtra, skillsSummary }: {
  hasParsedCv: boolean;
  sourceVersionId: string | null;
  /** Composed by the app layer (account name), so profile does not depend on the auth feature. */
  identity?: ProfileIdentity;
  /** Composed by the app layer (e.g. the assessed-level badge), so profile does not depend on other features. */
  skillExtra?: (skillId: number) => ReactNode;
  /** e.g. "Đã đánh giá 2/16", from the app layer. */
  skillsSummary?: ReactNode;
}) {
  const profile = useMyProfile();
  const highlights = useCvHighlights(hasParsedCv ? sourceVersionId : null);
  const [editing, setEditing] = useState(false);

  if (profile.isPending) return <LoadingSkeleton rows={4} />;
  if (profile.isError) return <ErrorState message={profile.error.message} onRetry={() => profile.refetch()} />;

  const p = profile.data;
  const skills = hasParsedCv ? p.skills.filter((skill) => skill.sourceCvVersionId === sourceVersionId) : [];
  const h = highlights.data?.highlights ?? null;
  const school = h?.education[0]?.school ?? null;
  const gpa = h?.education[0]?.gpa ?? h?.gpa ?? null;
  const checklist = completionChecklist(p, hasParsedCv, skills.length);
  const percent = Math.round((checklist.filter((c) => c.done).length / checklist.length) * 100);

  return (
    <div className="space-y-6">
      {/* ===== Đầu hồ sơ ===== */}
      <ScCard className="overflow-hidden">
        <div className="relative h-28 bg-sc-primary sm:h-36">
          {/* eslint-disable-next-line @next/next/no-img-element -- static illustration exported from the Figma file */}
          <img src={FIGMA.illustration} alt="" className="absolute inset-0 h-full w-full object-cover object-[center_30%] opacity-70" />
          <div className="absolute inset-0 bg-gradient-to-r from-sc-hero/80 via-sc-hero/40 to-transparent" aria-hidden="true" />
        </div>
        <div className="flex flex-col gap-5 px-6 pb-6 sm:flex-row sm:items-end sm:justify-between sm:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <span className="-mt-12 flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-4 border-white bg-sc-primary text-[32px] font-bold text-white shadow-md">
              {initials(identity?.name)}
            </span>
            <div className="min-w-0 pb-1">
              <h1 className="text-[24px] font-bold text-sc-ink">{identity?.name ?? 'Hồ sơ của tôi'}</h1>
              <p className="text-[15px] font-medium text-sc-title">{p.headline || 'Chưa có vị trí mong muốn'}</p>
              <p className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-sc-muted">
                {school && <span className="inline-flex items-center gap-1.5"><GraduationCap className="h-4 w-4" aria-hidden="true" />{school}</span>}
                {gpa && <span>GPA {gpa}</span>}
                {p.location && <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" aria-hidden="true" />{p.location}</span>}
                {identity?.email && <span>{identity.email}</span>}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-4">
            <div className="flex items-center gap-2.5">
              <ScDonut value={percent} size={56} strokeWidth={7} />
              <span className="text-[12px] leading-tight text-sc-muted">Hồ sơ<br />hoàn thiện</span>
            </div>
            <ScButton href="/student/cv" variant="outline">Cập nhật CV</ScButton>
            <ScButton href="/assessments">Đánh giá kỹ năng</ScButton>
          </div>
        </div>
      </ScCard>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* ===== Cột chính: nội dung CV ===== */}
        <CvHighlightsColumn cvVersionId={hasParsedCv ? sourceVersionId : null} ownSummary={p.summary} />

        {/* ===== Cột phụ ===== */}
        {/* Not sticky: a sidebar taller than the window could not be read to its end while the main column scrolled. */}
        <aside className="space-y-5">
          <Completion checklist={checklist} percent={percent} />

          <ScCard className="p-5" id="mong-muon">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-[16px] font-bold text-sc-primary"><Target className="h-[18px] w-[18px]" aria-hidden="true" />Mong muốn công việc</h2>
              {!editing && (
                <button type="button" onClick={() => setEditing(true)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[13px] font-semibold text-sc-primary hover:bg-sc-info-bg">
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Sửa
                </button>
              )}
            </div>
            {editing ? (
              <div className="mt-3">
                {/* key: reset uncontrolled inputs when the server copy changes */}
                <ProfileForm key={profile.dataUpdatedAt} profile={p} onDone={() => setEditing(false)} />
              </div>
            ) : (
              <dl className="mt-3 space-y-2.5 text-[14px]">
                <Goal label="Vị trí" value={p.headline} />
                <Goal label="Lĩnh vực" value={p.field} />
                <Goal label="Địa điểm" value={p.location} />
                <Goal label="Mức lương" value={salaryText(p.desiredSalaryMin, p.desiredSalaryMax)} />
                <Goal label="Cấp bậc" value={p.careerLevel ? CAREER_LEVEL_LABEL[p.careerLevel] : null} />
                <Goal label="Hình thức" value={p.employmentType ? EMPLOYMENT_TYPE_LABEL[p.employmentType] : null} />
                {!p.headline && !p.field && !p.location && (
                  <p className="text-[13px] text-sc-muted">Cho hệ thống biết vị trí bạn muốn để gợi ý việc làm sát hơn.</p>
                )}
              </dl>
            )}
          </ScCard>

          <div id="ky-nang" className="scroll-mt-24">
          <SkillsSection skills={skills} hasParsedCv={hasParsedCv} skillExtra={skillExtra} summary={skillsSummary}
            otherSkills={hasParsedCv ? highlights.data?.otherSkills ?? [] : []} />
          </div>

          <ScCard className="p-5">
            <h2 className="text-[16px] font-bold text-sc-primary">CV hiện tại</h2>
            <Link href="/student/cv" className="mt-3 flex items-center gap-3 rounded-xl border border-sc-line p-3 transition-colors hover:border-sc-primary">
              <span className="flex h-10 w-9 items-center justify-center rounded-md bg-sc-error-bg text-sc-danger-text"><FileText className="h-5 w-5" aria-hidden="true" /></span>
              <span className="min-w-0 text-[14px]">
                <span className="block font-semibold text-sc-ink">{hasParsedCv ? 'CV đã phân tích' : 'Chưa có CV'}</span>
                <span className="block text-[12px] text-sc-muted">{hasParsedCv ? 'Xem, tải xuống hoặc thay CV' : 'Tải CV (PDF, DOCX) để bắt đầu'}</span>
              </span>
            </Link>
          </ScCard>
        </aside>
      </div>
    </div>
  );
}

/**
 * "Hoàn thiện hồ sơ" = which profile fields are filled (not skill verification, not CV extraction confidence, not a
 * match score). Below 100%: the missing steps with where to fix them. At 100%: one compact success line that can be
 * expanded, instead of a full card of ticked items.
 */
function Completion({ checklist, percent }: { checklist: { label: string; done: boolean; href: string }[]; percent: number }) {
  const [open, setOpen] = useState(false);
  const complete = percent === 100;
  const list = (
    <ul className="mt-3 space-y-2 text-[14px]">
      {checklist.map((c) => (
        <li key={c.label} className="flex items-center gap-2.5">
          {c.done
            ? <span className="flex h-5 w-5 items-center justify-center rounded-full bg-sc-success-bg text-sc-success-text"><Check className="h-3.5 w-3.5" strokeWidth={3} /></span>
            : <Circle className="h-5 w-5 text-slate-300" aria-hidden="true" />}
          {c.done ? <span className="text-slate-700">{c.label}</span>
            : <Link href={c.href} className="font-medium text-sc-primary hover:underline">{c.label}</Link>}
        </li>
      ))}
    </ul>
  );
  if (!complete) {
    return (
      <ScCard className="p-5">
        <h2 className="text-[16px] font-bold text-sc-primary">Hoàn thiện hồ sơ · {percent}%</h2>
        <p className="mt-0.5 text-[12px] text-sc-muted">Còn {checklist.filter((c) => !c.done).length} mục; bấm vào mục để bổ sung.</p>
        {list}
      </ScCard>
    );
  }
  return (
    <ScCard className="px-5 py-3.5">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center justify-between gap-2 text-left">
        <span className="flex items-center gap-2 text-[14px] font-semibold text-slate-800">
          <CircleCheck className="h-5 w-5 text-sc-success-text" aria-hidden="true" />Hồ sơ đã đủ thông tin cơ bản
        </span>
        <ChevronDown className={`h-4 w-4 text-slate-500 transition-transform duration-std ease-sc-out ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && <div className="animate-fade-in">{list}</div>}
    </ScCard>
  );
}

/** "10 – 15 triệu", "Từ 10 triệu", "Đến 15 triệu" or null. */
function salaryText(min: number | null | undefined, max: number | null | undefined): string | null {
  const m = (v: number) => `${(v / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} triệu`;
  if (min != null && max != null) return min === max ? m(min) : `${m(min).replace(' triệu', '')} – ${m(max)}`;
  if (min != null) return `Từ ${m(min)}`;
  if (max != null) return `Đến ${m(max)}`;
  return null;
}

function Goal({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div className="grid grid-cols-[80px_minmax(0,1fr)] gap-2">
      <dt className="text-sc-muted">{label}</dt>
      <dd className="font-medium text-sc-ink">{value}</dd>
    </div>
  );
}

/** What makes the profile complete — every item is checked against real data, never a fixed number. */
function completionChecklist(p: StudentProfile, hasParsedCv: boolean, skillCount: number) {
  return [
    { label: 'Tải CV và phân tích xong', done: hasParsedCv, href: '/student/cv' },
    { label: 'Có kỹ năng từ CV', done: skillCount > 0, href: '/student/cv' },
    { label: 'Vị trí mong muốn', done: Boolean(p.headline), href: '#mong-muon' },
    { label: 'Lĩnh vực', done: Boolean(p.field), href: '#mong-muon' },
    { label: 'Địa điểm', done: Boolean(p.location), href: '#mong-muon' },
    { label: 'Giới thiệu bản thân', done: Boolean(p.summary), href: '#mong-muon' },
  ];
}

function initials(name?: string | null) {
  if (!name) return 'SV';
  const words = name.trim().split(/\s+/);
  return (words.length > 1 ? `${words[words.length - 2][0]}${words[words.length - 1][0]}` : words[0].slice(0, 2)).toUpperCase();
}
