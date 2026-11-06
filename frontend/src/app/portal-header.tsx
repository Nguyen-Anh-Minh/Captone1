'use client';

import { useRouter } from 'next/navigation';
import { ScPublicHeader } from '@/components/sc/public-header';
import type { Portal } from '@/components/sc/public-header';
import { useLogout } from '@/features/auth/api/auth-api';
import { NotificationBell } from '@/features/notifications/components/notification-bell';

export function PortalHeader({ portal }: { portal: Portal }) {
  const router = useRouter();
  const logout = useLogout();

  return (
    <ScPublicHeader
      portal={portal}
      actions={<NotificationBell />}
      loggingOut={logout.isPending}
      onLogout={() => logout.mutate(undefined, { onSettled: () => router.replace('/') })}
    />
  );
}
