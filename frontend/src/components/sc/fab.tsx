'use client';

import Link from 'next/link';
import { FIGMA } from '@/config/figma-assets';

/** "Trợ lý AI" floating button as in Figma: navy pill, robot icon, label; fixed bottom-right on every page. */
export function ScFab({ href = '/assistant' }: { href?: string }) {
  return (
    <Link
      href={href}
      aria-label="Mở Trợ lý AI"
      className="fixed bottom-6 right-6 z-50 inline-flex h-12 items-center gap-2 rounded-full bg-sc-primary pl-3 pr-5 text-[14px] font-semibold text-white shadow-[0_10px_24px_rgba(21,49,120,0.35)] transition-transform hover:-translate-y-0.5 hover:bg-sc-primary-hover"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- static asset exported from the Figma file */}
      <img src={FIGMA.robot} alt="" className="h-7 w-[26px] object-contain object-bottom" />
      Trợ lý AI
    </Link>
  );
}
