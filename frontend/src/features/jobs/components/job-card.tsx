'use client';

import Link from 'next/link';
import { Heart, MapPin } from 'lucide-react';
import { FigmaImage } from '@/components/ui/figma-image';
import { companyLogo, fitScale } from '@/config/figma-assets';
import type { JobSummary } from '../types';
import { JOB_TYPE_LABEL, formatSalary } from '../utils/format';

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
  const figmaLogo = companyLogo(job.company.name);
  const abbr = job.company.name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return (
    <div className="group relative flex h-full items-stretch gap-4 rounded-2xl border border-sc-input-line/40 bg-white p-4 transition-all hover:border-sc-input-line hover:shadow-[0_8px_24px_rgba(21,49,120,0.10)]">
      <Link href={`/jobs/${job.id}`} className="flex w-16 shrink-0 items-center justify-center" tabIndex={-1} aria-hidden="true">
        {figmaLogo ? (
          <FigmaImage image={figmaLogo} scale={fitScale(figmaLogo, 64, 44)} />
        ) : job.company.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- external company logo URL (companies.logo_url)
          <img src={job.company.logoUrl} alt="" className="h-12 w-12 rounded-xl object-cover" />
        ) : (
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-sc-surface text-[13px] font-bold text-sc-primary">
            {abbr || 'SC'}
          </span>
        )}
      </Link>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <Link href={`/jobs/${job.id}`} className="min-w-0">
            <span className="block truncate text-[16px] font-bold text-sc-title group-hover:underline">{job.title}</span>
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
            <span className="text-[12px] text-sc-muted">{JOB_TYPE_LABEL[job.jobType]}</span>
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
