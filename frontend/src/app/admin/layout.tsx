import type { ReactNode } from 'react';
import { PortalHeader } from '@/app/portal-header';

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6FB]">
      <PortalHeader portal="admin" />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
