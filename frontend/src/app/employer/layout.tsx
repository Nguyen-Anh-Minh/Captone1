import type { ReactNode } from 'react';
import { ScPublicFooter } from '@/components/sc/public-footer';
import { PortalHeader } from '@/app/portal-header';

/**
 * FE-1 — Khu Nhà tuyển dụng theo UI Design Document v1.2:
 * Header 2 (mục 2.1.2) + nội dung + Footer. Lỗi chuyển hướng vai trò
 * vẫn do middleware gốc đảm nhiệm (không đổi).
 */
export default function EmployerLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-sc-page">
      <PortalHeader portal="employer" />
      <main className="w-full flex-1">{children}</main>
      <ScPublicFooter />
    </div>
  );
}
