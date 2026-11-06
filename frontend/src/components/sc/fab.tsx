'use client';

import Link from 'next/link';
import { Bot } from 'lucide-react';

/**
 * FE-1 — Floating Button (AI) theo UI Design Document v1.2, mục 2.1.20b.5:
 * nền #153178, icon robot/trò chuyện, cố định góc dưới-phải, radius 50%.
 * Mở Trợ lý AI trên mọi màn hình → /assistant.
 */
export function ScFab({ href = '/assistant' }: { href?: string }) {
  return (
    <Link
      href={href}
      aria-label="Mở Trợ lý AI"
      title="Trợ lý AI"
      className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-sc-primary text-white shadow-[0_8px_20px_rgba(21,49,120,0.35)] transition-transform hover:scale-105 hover:bg-sc-primary-hover"
    >
      <Bot className="h-6 w-6" strokeWidth={1.8} />
    </Link>
  );
}
