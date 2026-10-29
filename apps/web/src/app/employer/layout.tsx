import type { ReactNode } from 'react';
import { PortalFrame } from '../portal-frame';

export default function Layout({ children }: { children: ReactNode }) {
  return <PortalFrame role="BUSINESS">{children}</PortalFrame>;
}
