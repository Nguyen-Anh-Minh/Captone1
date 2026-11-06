'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { LayoutDashboard, LogOut, MapPin, Search } from 'lucide-react';
import { BrandLogo } from '@/components/ui/brand-logo';
import { ScButton } from '@/components/sc/button';
import { getSession, setSession, type Session } from '@/lib/auth/session';
import { ROLE_HOME } from '@/types/role';
import { cn } from '@/utils/cn';

/**
 * FE-1 — Header theo UI Design Document v1.2:
 * - Header 1 (Candidate, mục 2.1.1): nền trắng, chữ đen; menu 15px x5
 *   (Việc làm, Hồ sơ & CV, Lộ trình học, Đơn ứng tuyển, Trợ lý AI);
 *   ô tìm kiếm "Vị trí, kỹ năng hoặc từ khóa"; Đăng nhập (outline) + Đăng ký (primary);
 *   hàng dưới: lọc "Địa điểm" + nút "Tìm kiếm" (primary).
 * - Header 2 (Employer, mục 2.1.2): menu x2 (Đăng tin tuyển dụng, Ứng viên),
 *   ô tìm kiếm "Nhập ...", chỉ-dẫn portal "Nhà tuyển dụng" (14px, xám #6F779C).
 * Đã đăng nhập → hiện "Vào trang quản lý" + "Đăng xuất" thay cho Đăng nhập/Đăng ký.
 */

interface NavItem {
  label: string;
  href: string;
}

const CANDIDATE_NAV: NavItem[] = [
  { label: 'Việc làm', href: '/jobs' },
  { label: 'Hồ sơ & CV', href: '/student/cv' },
  { label: 'Lộ trình học', href: '/roadmap' },
  { label: 'Đơn ứng tuyển', href: '/applications' },
  { label: 'Trợ lý AI', href: '/assistant' },
];

const EMPLOYER_NAV: NavItem[] = [
  { label: 'Đăng tin tuyển dụng', href: '/employer' },
  { label: 'Ứng viên', href: '/employer/applicants' },
];

/** `actions`: slot rendered for signed-in users (e.g. the notification bell composed in the app layer). */
export function ScPublicHeader({ portal = 'candidate', actions }: { portal?: 'candidate' | 'employer'; actions?: ReactNode }) {
  const router = useRouter();
  const [session, setSessionState] = useState<Session | null>(null);

  useEffect(() => {
    setSessionState(getSession());

    function onAuthChange() {
      setSessionState(getSession());
    }

    window.addEventListener('auth-change', onAuthChange);
    window.addEventListener('storage', onAuthChange);
    return () => {
      window.removeEventListener('auth-change', onAuthChange);
      window.removeEventListener('storage', onAuthChange);
    };
  }, []);

  const isEmployer = portal === 'employer';
  const nav = isEmployer ? EMPLOYER_NAV : CANDIDATE_NAV;

  function handleLogout() {
    setSession(null);
    setSessionState(null);
    router.push('/');
  }

  function submitSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const q = String(form.get('q') ?? '').trim();
    const location = String(form.get('location') ?? '').trim();
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (location) params.set('location', location);
    router.push(params.toString() ? `/jobs?${params.toString()}` : '/jobs');
  }

  return (
    <header className="sticky top-0 z-40 border-b border-sc-line bg-white">
      {/* Hàng 1: logo + menu + tài khoản */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-8">
          <Link href="/" aria-label="Về trang chủ" className="shrink-0 transition-opacity hover:opacity-90">
            <BrandLogo variant="dark" size="sm" />
          </Link>

          <div className="hidden min-w-0 items-center gap-3 md:flex">
            <nav className="flex items-center gap-6" aria-label="Menu chính">
              {nav.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  className="whitespace-nowrap text-[15px] font-medium text-sc-ink transition-colors hover:text-sc-primary"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            {isEmployer && (
              <span className="hidden whitespace-nowrap text-sm text-sc-muted lg:inline" title="Bạn đang ở cổng Nhà tuyển dụng">
                Nhà tuyển dụng
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          {/* Ô tìm kiếm gọn ở hàng 1 (mục 2.1.1.3 / 2.1.2.3) */}
          <form
            onSubmit={submitSearch}
            role="search"
            aria-label="Tìm việc làm"
            className="hidden w-56 items-center gap-2 rounded-[4px] border-[0.5px] border-sc-input-line px-3 py-2 transition-shadow focus-within:ring-2 focus-within:ring-sc-primary/25 lg:flex xl:w-72"
          >
            <Search className="h-4 w-4 shrink-0 text-sc-muted" strokeWidth={1.8} />
            <input
              type="text"
              name="q"
              placeholder={isEmployer ? 'Nhập ...' : 'Vị trí, kỹ năng hoặc từ khóa'}
              className="w-full bg-transparent text-sm text-sc-ink outline-none placeholder:text-sc-placeholder"
            />
          </form>

          {session ? (
            <>
              {actions}
              <Link
                href={ROLE_HOME[session.role] || '/'}
                className="inline-flex items-center gap-1.5 rounded-[4px] bg-sc-primary px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-sc-primary-hover"
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                Vào trang quản lý
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-[4px] border border-sc-line bg-white px-3 py-2 text-xs font-semibold text-sc-muted transition-colors hover:border-sc-danger-text hover:text-sc-danger-text"
              >
                <LogOut className="h-3.5 w-3.5" />
                Đăng xuất
              </button>
            </>
          ) : (
            <>
              <ScButton variant="outline" href="/login" className="px-4 py-2 text-xs sm:text-sm">
                Đăng nhập
              </ScButton>
              <ScButton variant="primary" href="/register" className="px-4 py-2 text-xs sm:text-sm">
                Đăng ký
              </ScButton>
            </>
          )}
        </div>
      </div>

      {/* Hàng 2 (Header 1, mục 6+7): lọc địa điểm + nút Tìm kiếm */}
      {!isEmployer && (
        <form
          onSubmit={submitSearch}
          aria-label="Tìm kiếm theo địa điểm"
          className={cn('border-t border-sc-line bg-white')}
        >
          <div className="mx-auto flex max-w-7xl items-center gap-2.5 px-4 py-2.5 sm:px-6">
            <div className="flex w-56 items-center gap-2 rounded-[4px] border-[0.5px] border-sc-input-line px-3 py-2 transition-shadow focus-within:ring-2 focus-within:ring-sc-primary/25">
              <MapPin className="h-4 w-4 shrink-0 text-sc-muted" strokeWidth={1.8} />
              <input
                type="text"
                name="location"
                placeholder="Địa điểm"
                className="w-full bg-transparent text-sm text-sc-ink outline-none placeholder:text-sc-placeholder"
              />
            </div>
            <ScButton type="submit" variant="primary" className="px-6 py-2 text-xs sm:text-sm">
              Tìm kiếm
            </ScButton>
          </div>
        </form>
      )}
    </header>
  );
}
