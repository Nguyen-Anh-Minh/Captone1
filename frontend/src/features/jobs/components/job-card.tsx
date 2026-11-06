'use client';

import Link from 'next/link';
import { Briefcase, Heart, MapPin } from 'lucide-react';
import type { JobSummary } from '../types';
import { JOB_TYPE_LABEL, formatSalary } from '../utils/format';
import { ScMatchBadge } from '@/components/sc/badge';

/**
 * FE-1 — Job Card theo UI Design Document v1.2, mục 2.1.20 "Cards / Job Card" + 2.1.9.4:
 * radius 8px, nền trắng, viền #E0E0E0; gồm logo công ty, tên việc, công ty,
 * lương, địa điểm, Match badge và icon yêu thích.
 * Click → /jobs/[id] (trang chi tiết mới theo mục 2.1.11).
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
  /** Real match score (GET /match) when known; no badge otherwise — never a made-up number. */
  matchScore?: number | null;
}) {
  const abbr = job.company.name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return (
    <div className="relative flex h-full flex-col justify-between gap-3 rounded-[8px] border border-sc-line bg-white p-4 transition-shadow hover:shadow-[0_4px_16px_rgba(21,49,120,0.10)]">
      {/* Yêu thích (mục Job Card: Favorite Icon) */}
      {onToggleFavorite && (
        <button
          type="button"
          aria-label={favored ? 'Bỏ yêu thích' : 'Lưu việc làm'}
          aria-pressed={favored}
          onClick={(e) => {
            e.preventDefault();
            onToggleFavorite(job.id);
          }}
          className="absolute right-3 top-3 cursor-pointer p-1 text-sc-muted transition-colors hover:text-sc-danger-text"
        >
          <Heart className={`h-4.5 w-4.5 h-[18px] w-[18px] ${favored ? 'fill-sc-danger-text text-sc-danger-text' : ''}`} strokeWidth={1.8} />
        </button>
      )}

      <Link href={`/jobs/${job.id}`} className="flex items-start gap-3">
        {job.company.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- external company logo URL (companies.logo_url)
          <img src={job.company.logoUrl} alt={job.company.name} className="h-11 w-11 shrink-0 rounded-[8px] object-cover" />
        ) : (
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[8px] bg-sc-surface text-xs font-extrabold text-sc-primary">
            {abbr || 'SC'}
          </span>
        )}
        <span className="min-w-0 pr-6">
          <span className="block truncate text-sm font-bold text-sc-ink transition-colors group-hover:text-sc-primary">
            {job.title}
          </span>
          <span className="mt-0.5 block truncate text-xs text-sc-muted">{job.company.name}</span>
        </span>
      </Link>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-sc-muted">
          <span className="inline-flex items-center gap-1 font-semibold text-sc-primary">
            <Briefcase className="h-3.5 w-3.5" strokeWidth={1.8} />
            {formatSalary(job)}
          </span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" strokeWidth={1.8} />
            {job.isRemote ? 'Remote' : job.location || 'Việt Nam'}
          </span>
          <span>{JOB_TYPE_LABEL[job.jobType]}</span>
        </div>
        {matchScore != null && <ScMatchBadge score={matchScore} />}
      </div>
    </div>
  );
}
