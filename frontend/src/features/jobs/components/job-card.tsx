'use client';

import Link from 'next/link';
import { Heart, MapPin } from 'lucide-react';
import { FigmaImage } from '@/components/ui/figma-image';
import { companyLogo, fitScale } from '@/config/figma-assets';
import { toneOf } from '@/utils/tone';
import { CompanyLogoImg } from '@/components/sc/logo';
import type { JobSummary } from '../types';
import { JOB_TYPE_LABEL, formatSalary } from '../utils/format';

const JOB_TYPE_TONE: Record<JobSummary['jobType'], string> = {
  INTERNSHIP: 'bg-sc-info-bg text-sc-title',
  FRESHER: 'bg-sc-success-bg text-sc-success-text',
  PART_TIME: 'bg-sc-match-bg text-sc-match-text',
  JUNIOR: 'bg-sc-tone-teal-bg text-sc-tone-teal-text',
  MIDDLE: 'bg-sc-tone-violet-bg text-sc-tone-violet-text',
  SENIOR: 'bg-sc-tone-rose-bg text-sc-tone-rose-text',
};

/**
 * Job card as in Figma "5. Việc làm": company logo on the left, title, company, salary and place,
 * the match pill top-right (only when a real score is known) and the save heart bottom-right.
 */
export function ScJobCard({
  job,
  favored,
  onToggleFavorite,
  matchScore,
}: {
  job: JobSummary;
  favored?: boolean;
  onToggleFavorite?: (id: string) => void;
  /** Real match score (GET /match) when known; no pill otherwise — never a made-up number. */
  matchScore?: number | null;
}) {
  const figmaLogo = job.company.logoUrl ? null : companyLogo(job.company.name);
  const abbr = job.company.name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
  const isNew = job.publishedAt ? Date.now() - new Date(job.publishedAt).getTime() < 3 * 86_400_000 : false;

  return (
    <div className="group relative flex h-full items-stretch gap-4 rounded-2xl border border-sc-input-line/40 bg-white p-4 transition-all hover:-translate-y-0.5 hover:border-sc-input-line hover:shadow-[0_8px_24px_rgba(21,49,120,0.10)]">
      <Link href={`/jobs/${job.id}`} className="flex w-[88px] shrink-0 items-center justify-center" tabIndex={-1} aria-hidden="true">
        {figmaLogo ? (
          <FigmaImage image={figmaLogo} scale={fitScale(figmaLogo, 64, 44)} />
        ) : job.company.logoUrl ? (
          <CompanyLogoImg src={job.company.logoUrl} alt="" className="h-[60px] w-[88px]" />
        ) : (
          <span className={`flex h-12 w-12 items-center justify-center rounded-xl text-[13px] font-bold ${toneOf(job.company.name)}`}>
            {abbr || 'SC'}
          </span>
        )}
      </Link>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <Link href={`/jobs/${job.id}`} className="min-w-0">
            <span className="flex items-center gap-2">
              <span className="truncate text-[16px] font-bold text-sc-title group-hover:underline">{job.title}</span>
              {isNew && <span className="shrink-0 rounded-full bg-sc-success-bg px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-sc-success-text">Mới</span>}
            </span>
            <span className="mt-0.5 block truncate text-[12px] text-sc-muted">{job.company.name}</span>
          </Link>
          {matchScore != null && (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-sc-success-bg px-3 py-1 text-[13px]">
              <b className="text-sc-title">{Math.round(matchScore)}%</b>
              <span className="font-bold text-sc-success-text">Match</span>
            </span>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-1">
            <span className="text-[15px] font-bold text-sc-primary">{formatSalary(job)}</span>
            <span className="inline-flex items-center gap-1 text-[13px] text-sc-chip-text">
              <MapPin className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
              {job.isRemote ? 'Remote' : job.location || 'Việt Nam'}
            </span>
            <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-medium ${JOB_TYPE_TONE[job.jobType]}`}>{JOB_TYPE_LABEL[job.jobType]}</span>
          </div>
          {onToggleFavorite && (
            <button
              type="button"
              aria-label={favored ? 'Bỏ lưu việc làm' : 'Lưu việc làm'}
              aria-pressed={favored}
              onClick={() => onToggleFavorite(job.id)}
              className="-m-1 shrink-0 rounded-full p-1 text-sc-primary transition-colors hover:text-sc-danger-text"
            >
              <Heart className={favored ? 'h-[18px] w-[18px] fill-sc-danger-text text-sc-danger-text' : 'h-[18px] w-[18px]'} strokeWidth={1.8} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
