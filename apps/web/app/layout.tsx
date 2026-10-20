import Link from 'next/link';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata = { title: 'Smart Career & Internship Platform' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body>
        <header>
          <Link className="logo" href="/">SMART CAREER</Link>
          <Link href="/jobs">Jobs</Link>
          <Link href="/login">Log in</Link>
          <Link href="/register">Sign up</Link>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
