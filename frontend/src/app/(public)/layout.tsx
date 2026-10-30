import type { ReactNode } from 'react';
import { PublicHeader } from '@/components/layout/public-header';
import { PublicFooter } from '@/components/layout/public-footer';

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6FB]">
      <PublicHeader />
      <main className="flex-1 w-full pb-10">
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}
