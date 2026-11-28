import type { ReactNode } from 'react';
import { AdminShell } from './admin-shell';

/** Admin Control Center: sidebar + topbar shell (docs/UI_UX_DESIGN_SYSTEM.md §3). Role redirects stay in middleware. */
export default function Layout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
