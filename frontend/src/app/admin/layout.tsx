import type { ReactNode } from 'react';
import { ScPublicFooter } from '@/components/sc/public-footer';
import { PortalHeader } from '@/app/portal-header';

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-sc-page">
      <PortalHeader portal="admin" />
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 sm:px-6">{children}</main>
      <ScPublicFooter />
    </div>
  );
}
