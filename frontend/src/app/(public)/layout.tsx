import type { ReactNode } from 'react';
import { ScPublicFooter } from '@/components/sc/public-footer';
import { ScSearchBand } from '@/components/sc/search-band';
import { PortalHeader } from '@/app/portal-header';

/**
 * FE-1 — Khu công khai theo UI Design Document v1.2: Header 1 (mục 2.1.1) + nội dung + Footer (mục 2.1.3).
 * Nền trang trắng (#FFFFFF) theo Style Guide — không đụng globals.css gốc.
 */
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="sc-candidate flex min-h-screen flex-col overflow-x-clip bg-sc-page">
      <PortalHeader portal="candidate" />
      <ScSearchBand />
      <main className="w-full flex-1">{children}</main>
      <ScPublicFooter />
    </div>
  );
}
