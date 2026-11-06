import type { ReactNode } from 'react';
import { ScPublicHeader } from '@/components/sc/public-header';
import { ScPublicFooter } from '@/components/sc/public-footer';
import { NotificationBell } from '@/features/notifications/components/notification-bell';

/**
 * FE-1 — Khu công khai theo UI Design Document v1.2: Header 1 (mục 2.1.1) + nội dung + Footer (mục 2.1.3).
 * Nền trang trắng (#FFFFFF) theo Style Guide — không đụng globals.css gốc.
 */
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <ScPublicHeader portal="candidate" actions={<NotificationBell />} />
      <main className="w-full flex-1">{children}</main>
      <ScPublicFooter />
    </div>
  );
}
