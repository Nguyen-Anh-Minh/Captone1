'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import {
  Briefcase,
  Compass,
  FileCheck2,
  FileText,
  Home,
  LogOut,
  Menu,
  Settings,
  TrendingUp,
  User,
  X,
  Star,
  Award,
} from 'lucide-react';
import { cn } from '@/utils/cn';

interface PortalShellProps {
  role: string;
  account?: ReactNode;
  onLogout: () => void;
  loggingOut?: boolean;
  children: ReactNode;
}

export function PortalShell({
  role,
  onLogout,
  loggingOut = false,
  children,
}: PortalShellProps) {
  const pathname = usePathname();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const navItems = [
    { href: '/student', label: 'Trang chủ' },
    { href: '/student/cv', label: 'Phân tích kỹ năng' },
    { href: '/skill-trends', label: 'Xu hướng tuyển dụng' },
    { href: '/student/profile', label: 'Hồ sơ của tôi' },
    { href: '/jobs', label: 'Đơn ứng tuyển' },
    { href: '/styleguide', label: 'Cài đặt' },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4 bg-white">
      <div className="space-y-6">
        {/* Brand Header matching Image 5: Blue square + CareerAI */}
        <Link href="/" className="flex items-center gap-2.5 px-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-white shadow-sm">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="h-5 w-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <span className="font-extrabold text-[#162E6B] text-lg tracking-tight">CareerAI</span>
        </Link>

        {/* User Card matching Image 5: Initial N + Ngân Thi, Job Seeker */}
        <div className="flex items-center gap-3 p-2 rounded-xl bg-slate-50 border border-slate-100">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#162E6B] text-white font-bold text-sm">
            N
          </div>
          <div className="min-w-0">
            <div className="font-bold text-xs sm:text-sm text-slate-900 truncate">Ngân Thi</div>
            <div className="text-[11px] text-slate-500">Job Seeker</div>
          </div>
        </div>

        {/* Navigation Links matching Image 5 */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileDrawerOpen(false)}
                className={cn(
                  'block rounded-lg px-3.5 py-2.5 text-xs sm:text-sm font-semibold transition-all',
                  active
                    ? 'bg-[#EFF6FF] text-[#2563EB]'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Logout button */}
      <div className="border-t border-slate-100 pt-3">
        <button
          onClick={onLogout}
          disabled={loggingOut}
          className="flex w-full items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-500 hover:text-red-600 transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span>{loggingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F4F6FB]">
      {/* Desktop Sidebar (240px) */}
      <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white fixed top-0 bottom-0 z-30">
        {sidebarContent}
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col md:pl-60">
        {/* Mobile Topbar */}
        <div className="flex md:hidden items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sticky top-0 z-20">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#2563EB] text-white font-bold text-xs">
              CA
            </div>
            <span className="font-bold text-navy-900 text-sm">CareerAI</span>
          </Link>
          <button
            onClick={() => setMobileDrawerOpen(true)}
            className="rounded p-1.5 text-slate-600 hover:bg-slate-100"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-40 md:hidden">
            <div
              className="fixed inset-0 bg-slate-900/40"
              onClick={() => setMobileDrawerOpen(false)}
            />
            <div className="fixed inset-y-0 left-0 w-64 bg-white shadow-modal z-50 flex flex-col">
              <div className="flex justify-end p-2 border-b border-slate-100">
                <button
                  onClick={() => setMobileDrawerOpen(false)}
                  className="rounded p-1 text-slate-500"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">{sidebarContent}</div>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
