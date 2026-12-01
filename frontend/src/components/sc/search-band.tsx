'use client';

import { usePathname, useRouter } from 'next/navigation';
import { MapPin, Search } from 'lucide-react';

/**
 * Navy job-search band under the header — only where searching jobs is the context: job detail pages (/jobs/:id).
 * Not on the home page (search sits in the hero), /jobs (own search and filters), nor on profile, CV, applications,
 * career, roadmap, assessments, assistant pages, where it was an unrelated blue bar (Candidate redesign 2026-11-28).
 */
export function ScSearchBand() {
  const pathname = usePathname();
  const router = useRouter();
  if (!pathname.startsWith('/jobs/')) return null;

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const params = new URLSearchParams();
    for (const key of ['q', 'location'] as const) {
      const value = String(form.get(key) ?? '').trim();
      if (value) params.set(key, value);
    }
    router.push(params.toString() ? `/jobs?${params.toString()}` : '/jobs');
  }

  return (
    <div className="bg-sc-primary">
      <form onSubmit={submit} role="search" aria-label="Tìm việc làm" className="mx-auto flex max-w-[1200px] flex-col gap-3 px-4 py-4 sm:px-6 md:flex-row">
        <label className="flex h-11 flex-1 items-center gap-3 rounded-[10px] bg-white px-4">
          <Search className="h-[18px] w-[18px] text-sc-primary" strokeWidth={2} aria-hidden="true" />
          <span className="sr-only">Vị trí, kỹ năng hoặc từ khóa</span>
          <input name="q" placeholder="Vị trí, kỹ năng hoặc từ khóa" className="w-full bg-transparent text-[15px] outline-none placeholder:text-sc-muted" />
        </label>
        <label className="flex h-11 items-center gap-3 rounded-[10px] bg-white px-4 md:w-[260px]">
          <MapPin className="h-[18px] w-[18px] text-sc-primary" strokeWidth={2} aria-hidden="true" />
          <span className="sr-only">Địa điểm</span>
          <input name="location" placeholder="Địa điểm" className="w-full bg-transparent text-[15px] outline-none placeholder:text-sc-muted" />
        </label>
        <button type="submit" className="h-11 rounded-[10px] bg-sc-surface px-8 text-[15px] font-semibold text-sc-primary transition-colors hover:bg-white">
          Tìm kiếm
        </button>
      </form>
    </div>
  );
}
