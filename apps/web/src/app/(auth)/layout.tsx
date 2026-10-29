import Link from 'next/link';
import type { ReactNode } from 'react';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-xl bg-white p-8 shadow-sm">
        <Link href="/" className="font-bold text-primary-600">SMART CAREER</Link>
        <div className="mt-6">{children}</div>
      </div>
    </main>
  );
}
