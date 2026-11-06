'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Briefcase,
  Building2,
  Cpu,
  HeartPulse,
  Landmark,
  MapPin,
  Palette,
  PenTool,
  Search,
  Users,
} from 'lucide-react';
import { ScRoleSelectDialog } from '@/components/sc/role-select-dialog';
import { useHomeSummary } from '@/features/jobs/api/jobs-api';
import { getSession } from '@/lib/auth/session';

/**
 * FE-1 — Trang chủ theo UI Design Document v1.2, mục 2.1.4:
 * 1. Header 1 (qua layout)  2. Hero: ảnh nền thành phố + lớp phủ tối
 * 3. Tiêu đề "Tìm công việc phù hợp với bạn" (2.5rem, đậm, trắng)
 * 4. Mô tả trắng  5. Thanh tìm kiếm (2 ô + "Tìm kiếm")
 * 6. "Top ngành nghề nổi bật": 8 thẻ ngành (icon + tên + số việc làm)
 * 7. "Nhà tuyển dụng nổi bật": 5 logo (FPT Software, SHB, LG, MB, GREEN SM)
 * 8. Footer (qua layout). Thêm: Role Selection modal (mục 2.1.8) cho khách.
 * Ngành + số việc làm và công ty nổi bật lấy từ GET /home/summary (BE-2), không còn số liệu mẫu.
 */

/** Icon theo tên ngành (field do nhà tuyển dụng nhập); ngành lạ dùng icon chung. */
const FIELD_ICONS: [RegExp, typeof Briefcase][] = [
  [/công nghệ|cntt|phần mềm|it\b/i, Cpu],
  [/kinh doanh|bán hàng/i, Briefcase],
  [/marketing|truyền thông/i, PenTool],
  [/kế toán|kiểm toán|tài chính|ngân hàng/i, Landmark],
  [/nhân sự/i, Users],
  [/thiết kế/i, Palette],
  [/y tế/i, HeartPulse],
];
const iconOfField = (field: string) => FIELD_ICONS.find(([re]) => re.test(field))?.[1] ?? Building2;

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
  const fields = (summary.data?.fields ?? []).slice(0, 8);
  const companies = (summary.data?.topCompanies ?? []).slice(0, 5);
  const [keyword, setKeyword] = useState('');
  const [location, setLocation] = useState('');
  // Role Selection (mục 2.1.8): tự mở 1 lần sau khi vào trang chủ nếu khách chưa đăng nhập.
  const [roleDialogOpen, setRoleDialogOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      if (!getSession()) setRoleDialogOpen(true);
    }, 800);
    return () => clearTimeout(t);
  }, []);

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (keyword.trim()) params.set('q', keyword.trim());
    if (location.trim()) params.set('location', location.trim());
    router.push(params.toString() ? `/jobs?${params.toString()}` : '/jobs');
  }

  return (
    <div className="bg-white">
      {/* ===== Hero: ảnh nền thành phố + lớp phủ tối (mục 2.1.4.2) ===== */}
      <section className="relative overflow-hidden bg-sc-primary text-white">
        {/* Skyline thành phố vector + lớp phủ tối */}
        <div className="pointer-events-none absolute inset-0 opacity-25" aria-hidden="true">
          <svg className="absolute bottom-0 h-48 w-full" preserveAspectRatio="none" viewBox="0 0 1200 200">
            <path
              fill="#000000"
              d="M0,200 L0,140 L50,140 L50,100 L90,100 L90,140 L130,140 L130,60 L180,60 L180,140 L230,140 L230,90 L280,90 L280,140 L340,140 L340,40 L400,40 L400,140 L470,140 L470,70 L530,70 L530,140 L600,140 L600,30 L660,30 L660,140 L720,140 L720,80 L780,80 L780,140 L840,140 L840,50 L910,50 L910,140 L970,140 L970,100 L1030,100 L1030,140 L1090,140 L1090,70 L1150,70 L1150,140 L1200,140 L1200,200 Z"
            />
          </svg>
          <svg className="absolute bottom-0 h-28 w-full opacity-70" preserveAspectRatio="none" viewBox="0 0 1200 100">
            <path fill="#000000" d="M0,100 L0,60 L80,60 L80,30 L160,30 L160,60 L260,60 L260,10 L340,10 L340,60 L460,60 L460,40 L560,40 L560,60 L700,60 L700,20 L780,20 L780,60 L900,60 L900,45 L1000,45 L1000,60 L1200,60 L1200,100 Z" />
          </svg>
        </div>
        <div className="absolute inset-0 bg-black/30" aria-hidden="true" />

        <div className="relative z-10 mx-auto max-w-4xl space-y-5 px-4 pb-24 pt-16 text-center sm:pt-20">
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl md:text-[2.5rem]">
            Tìm công việc phù hợp với bạn
          </h1>
          <p className="mx-auto max-w-2xl text-base leading-relaxed text-white/90">
            Khám phá cơ hội nghề nghiệp, phân tích kỹ năng và định hướng phát triển nghề nghiệp.
          </p>

          {/* Thanh tìm kiếm: 2 ô + nút (mục 2.1.4.5) */}
          <form
            onSubmit={submitSearch}
            role="search"
            aria-label="Tìm việc làm"
            className="mx-auto mt-8 flex max-w-3xl flex-col items-stretch gap-2 rounded-[8px] bg-white p-2 text-sc-ink shadow-modal md:flex-row md:items-center md:rounded-full"
          >
            <div className="flex flex-1 items-center gap-2.5 px-4 py-2">
              <Search className="h-4 w-4 shrink-0 text-sc-muted" strokeWidth={1.8} />
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Vị trí, kỹ năng hoặc từ khóa"
                aria-label="Vị trí, kỹ năng hoặc từ khóa"
                className="w-full bg-transparent text-sm outline-none placeholder:text-sc-placeholder"
              />
            </div>
            <div className="hidden h-7 w-px bg-sc-line md:block" />
            <div className="flex items-center gap-2.5 px-4 py-2 md:w-56">
              <MapPin className="h-4 w-4 shrink-0 text-sc-muted" strokeWidth={1.8} />
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Địa điểm"
                aria-label="Địa điểm"
                className="w-full bg-transparent text-sm outline-none placeholder:text-sc-placeholder"
              />
            </div>
            <button
              type="submit"
              className="shrink-0 rounded-[4px] bg-sc-primary px-8 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sc-primary-hover md:rounded-full"
            >
              Tìm kiếm
            </button>
          </form>
        </div>
      </section>

      {/* ===== Top ngành nghề nổi bật (mục 2.1.4.6–7): 8 thẻ ngành ===== */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <h2 className="text-2xl font-extrabold text-sc-ink">Top ngành nghề nổi bật</h2>
        {summary.isPending && <p className="mt-6 text-sm text-sc-muted">Đang tải ngành nghề…</p>}
        {summary.isError && (
          <p className="mt-6 text-sm text-sc-muted">
            Không tải được dữ liệu (backend Core cổng 3001 chưa chạy?).{' '}
            <button type="button" onClick={() => summary.refetch()} className="font-semibold text-sc-primary underline">
              Thử lại
            </button>
          </p>
        )}
        {summary.isSuccess && fields.length === 0 && <p className="mt-6 text-sm text-sc-muted">Chưa có tin tuyển dụng nào đang mở.</p>}
        <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
          {fields.map((ind) => {
            const Icon = iconOfField(ind.field);
            return (
              <button
                key={ind.field}
                type="button"
                onClick={() => router.push(`/jobs?field=${encodeURIComponent(ind.field)}`)}
                className="group flex flex-col items-start gap-3 rounded-[8px] border border-sc-line bg-white p-4 text-left transition-all hover:border-sc-primary hover:shadow-[0_4px_16px_rgba(21,49,120,0.10)]"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-[8px] bg-sc-surface text-sc-primary transition-colors group-hover:bg-sc-primary group-hover:text-white">
                  <Icon className="h-5 w-5" strokeWidth={1.7} />
                </span>
                <span>
                  <span className="block text-sm font-bold text-sc-ink">{ind.field}</span>
                  <span className="mt-0.5 block text-xs text-sc-muted">{ind.jobCount.toLocaleString('vi-VN')} việc làm</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ===== Nhà tuyển dụng nổi bật (mục 2.1.4.8–9): 5 logo ===== */}
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-extrabold text-sc-ink">Nhà tuyển dụng nổi bật</h2>
          <button
            type="button"
            onClick={() => router.push('/jobs')}
            className="inline-flex items-center gap-1 text-[13px] text-sc-muted transition-colors hover:text-sc-primary"
          >
            Xem tất cả <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
          {companies.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => router.push(`/jobs?companyId=${c.id}`)}
              className="flex flex-col items-center gap-3 rounded-[8px] border border-sc-line bg-white p-5 transition-all hover:border-sc-primary hover:shadow-[0_4px_16px_rgba(21,49,120,0.10)]"
            >
              {c.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- external company logo URL (companies.logo_url)
                <img src={c.logoUrl} alt={c.name} className="h-12 w-12 rounded-[8px] object-cover" />
              ) : (
                <span className="flex h-12 w-12 items-center justify-center rounded-[8px] bg-sc-primary text-sm font-extrabold tracking-wide text-white">
                  {abbrOf(c.name)}
                </span>
              )}
              <span className="text-center text-xs font-semibold text-sc-ink">{c.name}</span>
              <span className="text-[11px] text-sc-muted">{c.openJobs} việc đang tuyển</span>
            </button>
          ))}
        </div>
      </section>

      {/* Role Selection modal (mục 2.1.8) — khách vào trang chủ */}
      <ScRoleSelectDialog open={roleDialogOpen} onClose={() => setRoleDialogOpen(false)} />
    </div>
  );
}
