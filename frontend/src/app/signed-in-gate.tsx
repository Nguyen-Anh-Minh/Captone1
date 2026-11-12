'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { LogIn } from 'lucide-react';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { getSession } from '@/lib/auth/session';
import type { Role } from '@/types/role';

/**
 * App-layer guard for pages that live in the public layout (FE-1 header) but show personal data,
 * e.g. /applications, /roadmap, /assistant. UX only: the Core API still enforces access.
 */
export function SignedInGate({ role, children }: { role: Role; children: ReactNode }) {
  const pathname = usePathname();
  const [state, setState] = useState<'checking' | 'ok' | 'signed-out' | 'wrong-role'>('checking');

  useEffect(() => {
    const session = getSession();
    setState(!session ? 'signed-out' : session.role === role ? 'ok' : 'wrong-role');
  }, [role]);

  if (state === 'ok') return <>{children}</>;
  if (state === 'checking') return null;

  return (
    <div className="py-10">
      <ScCard className="mx-auto max-w-md p-8 text-center">
        <LogIn className="mx-auto h-8 w-8 text-sc-primary" strokeWidth={1.6} />
        <h1 className="mt-3 text-[20px] font-bold text-sc-primary">
          {state === 'signed-out' ? 'Đăng nhập để tiếp tục' : 'Trang này dành cho ứng viên'}
        </h1>
        <p className="mt-1 text-sm text-sc-muted">
          {state === 'signed-out'
            ? 'Bạn cần đăng nhập bằng tài khoản ứng viên để xem nội dung này.'
            : 'Hãy đăng nhập bằng tài khoản ứng viên để xem nội dung này.'}
        </p>
        <ScButton href={`/login?next=${encodeURIComponent(pathname)}`} className="mt-5">
          Đăng nhập
        </ScButton>
      </ScCard>
    </div>
  );
}
