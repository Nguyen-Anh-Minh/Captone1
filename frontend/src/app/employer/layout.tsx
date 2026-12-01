import type { ReactNode } from 'react';
import { EmployerShell } from './employer-shell';

/**
 * HR Portal: sidebar + topbar shell shared with the Admin portal (docs/UI_UX_DESIGN_SYSTEM.md §4).
 * Role redirects stay in the root middleware.
 */
export default function EmployerLayout({ children }: { children: ReactNode }) {
  return <EmployerShell>{children}</EmployerShell>;
}
