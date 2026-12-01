'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Building2, Calculator, Factory, GraduationCap, HardHat, Laptop, Megaphone, Palette, Plane, Scale, Stethoscope, Truck, Users, type LucideIcon } from 'lucide-react';
import { FigmaImage } from '@/components/ui/figma-image';
import { companyLogo, FIGMA } from '@/config/figma-assets';
import { useHomeSummary } from '@/features/jobs/api/jobs-api';
import { toneOf } from '@/utils/tone';
import { CompanyLogoImg } from '@/components/sc/logo';

/**
 * Trang chủ theo Figma "1. Trang chủ" (bản nhóm CareerIgnite): hero ảnh thành phố + lớp phủ #03194A 60%,
 * tiêu đề Dela Gothic One, khung tìm kiếm trắng; "Top ngành nghề nổi bật" và "Nhà tuyển dụng nổi bật".
 * Ngành, số việc làm và công ty lấy từ GET /home/summary — không dùng số mẫu của Figma.
 */

/** Icons of the sector groups that have no Figma icon (ADR-0008: the board covers every sector, not only IT). */
/** One icon set (Lucide, same stroke) for every sector; the Figma raster icons were a different style. */
const SECTOR_ICONS: { match: RegExp; icon: LucideIcon }[] = [
  { match: /công nghệ|thông tin|phần mềm/i, icon: Laptop },
  { match: /kinh doanh|marketing|bán hàng/i, icon: Megaphone },
  { match: /kế toán|tài chính|ngân hàng/i, icon: Calculator },
  { match: /logistics|vận tải|chuỗi cung ứng/i, icon: Truck },
  { match: /sản xuất|chế tạo|cơ khí/i, icon: Factory },
  { match: /nhân sự|hành chính/i, icon: Users },
  { match: /y tế|dược/i, icon: Stethoscope },
  { match: /giáo dục|đào tạo/i, icon: GraduationCap },
  { match: /kỹ thuật|xây dựng/i, icon: HardHat },
  { match: /thiết kế|sáng tạo/i, icon: Palette },
  { match: /luật|pháp lý/i, icon: Scale },
  { match: /du lịch|khách sạn|nhà hàng/i, icon: Plane },
];

const abbrOf = (name: string) =>
  name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

export default function HomePage() {
  const router = useRouter();
  const summary = useHomeSummary();
  // Every sector group (ADR-0008), busiest first; an empty group stays visible so the board shows its breadth.
  const sectors = summary.data?.sectors ?? (summary.data?.fields ?? []).map((f) => ({ sector: f.field, jobCount: f.jobCount }));
  const companies = (summary.data?.topCompanies ?? []).slice(0, 5);
  const [keyword, setKeyword] = useState('');
  const [location, setLocation] = useState('');

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (keyword.trim()) params.set('q', keyword.trim());
    if (location.trim()) params.set('location', location.trim());
    router.push(params.toString() ? `/jobs?${params.toString()}` : '/jobs');
  }

  return (
    <div className="bg-white">
      {/* ===== Hero ===== */}
      <section className="relative overflow-hidden text-white">
        {/* eslint-disable-next-line @next/next/no-img-element -- static asset exported from the Figma file */}
        <img src={FIGMA.hero} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-sc-hero/65" aria-hidden="true" />

        <div className="relative mx-auto flex max-w-[1200px] flex-col items-center px-4 pb-20 pt-32 text-center sm:px-6 lg:pb-24 lg:pt-40">
          <h1 className="font-display text-[clamp(30px,4.2vw,52px)] leading-[1.15]">Tìm công việc phù hợp với bạn</h1>
          <p className="mt-4 max-w-2xl text-base text-white/85 sm:text-lg">
            Khám phá cơ hội nghề nghiệp, phân tích kỹ năng và định hướng phát triển nghề nghiệp.
          </p>

          <form
            onSubmit={submitSearch}
            role="search"
            aria-label="Tìm việc làm"
            className="mt-10 flex w-full max-w-[880px] flex-col gap-2.5 rounded-2xl bg-white p-2.5 text-left shadow-[0_12px_40px_rgba(3,25,74,0.25)] md:flex-row md:items-center"
          >
            <label className="flex h-12 flex-1 items-center gap-3 rounded-[10px] border border-slate-200 px-4 focus-within:border-sc-primary">
              {/* eslint-disable-next-line @next/next/no-img-element -- static asset exported from the Figma file */}
              <img src={FIGMA.searchIcon} alt="" className="h-5 w-[18px] object-cover mix-blend-darken" />
              <span className="sr-only">Vị trí, kỹ năng hoặc từ khóa</span>
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Vị trí, kỹ năng hoặc từ khóa"
                className="w-full bg-transparent text-[15px] text-sc-ink outline-none placeholder:text-sc-muted"
              />
            </label>
            <label className="flex h-12 items-center gap-3 rounded-[10px] border border-slate-200 px-4 focus-within:border-sc-primary md:w-[240px]">
              {/* eslint-disable-next-line @next/next/no-img-element -- static asset exported from the Figma file */}
              <img src={FIGMA.locationIcon} alt="" className="h-5 w-5 object-cover" />
              <span className="sr-only">Địa điểm</span>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Địa điểm"
                className="w-full bg-transparent text-[15px] text-sc-ink outline-none placeholder:text-sc-muted"
              />
            </label>
            <button
              type="submit"
              className="h-12 rounded-[10px] bg-sc-primary px-8 text-[15px] font-semibold text-white transition-colors hover:bg-sc-primary-hover md:w-[160px]"
            >
              Tìm việc
            </button>
          </form>
        </div>
      </section>

      {/* ===== Top ngành nghề nổi bật ===== */}
      <section className="mx-auto max-w-[1200px] px-4 pt-16 sm:px-6">
        <h2 className="text-2xl font-bold text-sc-primary sm:text-[28px]">Top ngành nghề nổi bật</h2>
        {summary.isPending && <p className="mt-6 text-[15px] text-sc-muted">Đang tải ngành nghề…</p>}
        {summary.isError && (
          <p className="mt-6 text-[15px] text-sc-muted">
            Không tải được dữ liệu (backend Core cổng 3001 chưa chạy?).{' '}
            <button type="button" onClick={() => summary.refetch()} className="font-semibold text-sc-primary underline">
              Thử lại
            </button>
          </p>
        )}
        {summary.isSuccess && sectors.length === 0 && <p className="mt-6 text-[15px] text-sc-muted">Chưa có tin tuyển dụng nào đang mở.</p>}
        {/* Columns chosen so the last row is (nearly) full (11 sectors: 6 + 5, centred) instead of one card alone; one
            icon style for every sector (Candidate redesign 2026-11-28). */}
        <div className="mt-6 flex flex-wrap justify-center gap-4 lg:gap-5" style={{ ['--cols' as string]: balancedColumns(sectors.length) }}>
          {sectors.map((ind) => {
            const Lucide = SECTOR_ICONS.find((s) => s.match.test(ind.sector))?.icon ?? Building2;
            return (
              <button
                key={ind.sector}
                type="button"
                onClick={() => router.push(`/jobs?sector=${encodeURIComponent(ind.sector)}`)}
                className="group flex h-[148px] basis-[calc((100%-16px)/2)] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 text-center transition-[transform,box-shadow,border-color] duration-std ease-sc-out hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-card active:translate-y-0 sm:basis-[calc((100%-32px)/3)] lg:basis-[calc((100%-(var(--cols)-1)*20px)/var(--cols))]"
              >
                <span className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-transform duration-std ease-sc-out group-hover:scale-110 ${toneOf(ind.sector)}`}>
                  <Lucide className="h-6 w-6" strokeWidth={1.7} aria-hidden="true" />
                </span>
                <span className="mt-3 text-[15px] font-semibold leading-snug text-slate-900">{ind.sector}</span>
                <span className="mt-1 inline-flex items-center gap-1 text-[13px] font-medium text-sc-primary">
                  {ind.jobCount > 0 ? `${ind.jobCount.toLocaleString('vi-VN')} việc làm` : 'Sắp có việc làm'}
                  <ArrowRight className="h-3.5 w-3.5 -translate-x-1 opacity-0 transition-[opacity,transform] duration-fast group-hover:translate-x-0 group-hover:opacity-100" aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ===== Nhà tuyển dụng nổi bật ===== */}
      <section className="mx-auto max-w-[1200px] px-4 pb-20 pt-16 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl font-bold text-sc-primary sm:text-[28px]">Nhà tuyển dụng nổi bật</h2>
          <button
            type="button"
            onClick={() => router.push('/jobs')}
            className="inline-flex items-center gap-1 text-[14px] font-semibold text-sc-primary hover:underline"
          >
            Xem tất cả <ArrowRight className="h-4 w-4" />
          </button>
        </div>
        {summary.isSuccess && companies.length === 0 && <p className="mt-6 text-[15px] text-sc-muted">Chưa có nhà tuyển dụng nào.</p>}
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 lg:gap-5">
          {companies.map((c) => {
            const logo = c.logoUrl ? null : companyLogo(c.name);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => router.push(`/jobs?companyId=${c.id}`)}
                title={`${c.name} · ${c.openJobs} việc đang tuyển`}
                className="relative flex h-[148px] flex-col items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-3 transition-[transform,box-shadow,border-color] duration-std ease-sc-out hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-card"
              >
                {/* No "TOP" ribbon: the platform has no data that ranks employers (Candidate redesign 2026-11-28). */}
                {logo ? (
                  <FigmaImage image={logo} scale={0.7} alt={c.name} className="max-w-full" />
                ) : c.logoUrl ? (
                  <CompanyLogoImg src={c.logoUrl} alt={c.name} className="h-14 w-[140px]" />
                ) : (
                  <span className={`flex h-12 w-12 items-center justify-center rounded-xl text-[15px] font-bold ${toneOf(c.name)}`}>
                    {abbrOf(c.name)}
                  </span>
                )}
                {!logo && <span className="line-clamp-2 text-center text-[14px] font-semibold text-sc-ink">{c.name}</span>}
                <span className="text-[12px] text-sc-muted">{c.openJobs} việc đang tuyển</span>
              </button>
            );
          })}
        </div>
      </section>

    </div>
  );
}

/** Columns (4–6) whose last row is the fullest for `n` cards, ties to more columns: 11 → 6 (6 + 5), 10 → 5, 8 → 4. */
function balancedColumns(n: number): number {
  let best = 5;
  let bestScore = -1;
  for (const c of [6, 5, 4]) {
    const last = n % c === 0 ? c : n % c;
    const score = last / c;
    if (score > bestScore) { best = c; bestScore = score; }
  }
  return best;
}
