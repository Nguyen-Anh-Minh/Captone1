'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { BrandLogo } from '@/components/ui/brand-logo';
import { cn } from '@/utils/cn';

export function PublicHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  const links = [
    { href: '/', label: 'Trang chủ' },
    { href: '/jobs', label: 'Việc làm' },
    { href: '/student', label: 'Công ty' },
    { href: '/skill-trends', label: 'Kỹ năng & Xu hướng' },
    { href: '/student/cv', label: 'Tài nguyên' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#162E6B] text-white shadow-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 py-3.5">
        {/* Brand logo */}
        <BrandLogo variant="light" />

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-200">
          {links.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'transition-colors duration-150 py-1 hover:text-white',
                  active ? 'text-white font-bold' : 'text-slate-300',
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Desktop Auth CTA */}
        <div className="hidden md:flex items-center gap-3">
          <Link
            href="/login"
            className="rounded-control bg-white px-4 py-1.5 text-xs font-bold text-navy-800 hover:bg-slate-100 transition-all shadow-sm"
          >
            Đăng nhập
          </Link>
          <Link
            href="/register"
            className="rounded-control bg-[#2563EB] px-4 py-1.5 text-xs font-bold text-white hover:bg-blue-700 transition-all shadow-sm"
          >
            Đăng ký
          </Link>
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="lg:hidden rounded-control p-1.5 text-slate-200 hover:bg-white/10 transition-colors"
          aria-label={mobileOpen ? 'Đóng menu' : 'Mở menu'}
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-white/10 bg-[#162E6B] px-4 py-4 space-y-3">
          <nav className="space-y-1">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'block rounded-control px-3 py-2 text-sm font-medium transition-colors',
                  pathname === link.href ? 'bg-white/10 text-white font-bold' : 'text-slate-300 hover:text-white',
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="border-t border-white/10 pt-3 flex gap-2">
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="flex-1 text-center rounded-control bg-white py-2 text-xs font-bold text-navy-800"
            >
              Đăng nhập
            </Link>
            <Link
              href="/register"
              onClick={() => setMobileOpen(false)}
              className="flex-1 text-center rounded-control bg-[#2563EB] py-2 text-xs font-bold text-white"
            >
              Đăng ký
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
