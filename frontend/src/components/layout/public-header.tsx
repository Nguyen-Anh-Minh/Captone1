'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Menu, X, LogOut, LayoutDashboard } from 'lucide-react';
import { BrandLogo } from '@/components/ui/brand-logo';
import { getSession, setSession, type Session } from '@/lib/auth/session';
import { ROLE_HOME } from '@/types/role';
import { cn } from '@/utils/cn';

export function PublicHeader() {
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [session, setSessionState] = useState<Session | null>(null);

  useEffect(() => {
    // Read session on mount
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

  function handleLogout() {
    setSession(null);
    setSessionState(null);
    router.push('/');
  }

  // Toolbar links - as requested, temporarily disabled from clicking
  const disabledNavLinks = [
    { label: 'Trang chủ' },
    { label: 'Việc làm' },
    { label: 'Công ty' },
    { label: 'Kỹ năng & Xu hướng' },
    { label: 'Tài nguyên' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#162E6B] text-white shadow-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 py-3.5">
        {/* Brand logo */}
        <Link href="/" className="hover:opacity-90 transition-opacity">
          <BrandLogo variant="light" />
        </Link>

        {/* Desktop Nav - Disabled temporarily per request */}
        <nav className="hidden lg:flex items-center gap-7 text-sm font-medium">
          {disabledNavLinks.map((link) => (
            <span
              key={link.label}
              className="py-1 text-slate-300/80 cursor-not-allowed select-none transition-colors"
              title="Chức năng tạm thời đang khóa để kiểm tra Đăng ký / Đăng nhập"
            >
              {link.label}
            </span>
          ))}
        </nav>

        {/* Desktop Auth CTA */}
        <div className="hidden md:flex items-center gap-3">
          {session ? (
            <div className="flex items-center gap-3">
              <Link
                href={ROLE_HOME[session.role] || '/student'}
                className="flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3.5 py-1.5 text-xs font-bold text-white transition-all shadow-sm"
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                <span>Trang quản lý ({session.role})</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Đăng xuất</span>
              </button>
            </div>
          ) : (
            <>
              {/* Button Đăng nhập: Fixed clear contrast, bold navy text on white background */}
              <Link
                href="/login"
                className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-[#162E6B] hover:bg-slate-100 transition-all shadow-sm border border-transparent block"
                style={{ color: '#162E6B' }}
              >
                Đăng nhập
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 transition-all shadow-sm block"
              >
                Đăng ký
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="lg:hidden rounded-lg p-1.5 text-slate-200 hover:bg-white/10 transition-colors"
          aria-label={mobileOpen ? 'Đóng menu' : 'Mở menu'}
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-white/10 bg-[#162E6B] px-4 py-4 space-y-3">
          <nav className="space-y-1">
            {disabledNavLinks.map((link) => (
              <span
                key={link.label}
                className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-300/70 cursor-not-allowed select-none"
              >
                {link.label}
              </span>
            ))}
          </nav>

          <div className="border-t border-white/10 pt-3 flex gap-2">
            {session ? (
              <div className="w-full space-y-2">
                <Link
                  href={ROLE_HOME[session.role] || '/student'}
                  onClick={() => setMobileOpen(false)}
                  className="block text-center rounded-lg bg-blue-600 py-2 text-xs font-bold text-white"
                >
                  Trang quản lý ({session.role})
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    handleLogout();
                    setMobileOpen(false);
                  }}
                  className="w-full text-center rounded-lg bg-white/10 py-2 text-xs font-semibold text-slate-200"
                >
                  Đăng xuất
                </button>
              </div>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center rounded-lg bg-white py-2 text-xs font-bold text-[#162E6B]"
                  style={{ color: '#162E6B' }}
                >
                  Đăng nhập
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center rounded-lg bg-[#2563EB] py-2 text-xs font-bold text-white"
                >
                  Đăng ký
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
