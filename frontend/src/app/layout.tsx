import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: 'Smart Career & Internship Platform — Nền tảng Hướng nghiệp & Việc làm OKF',
  description: 'Hệ thống thẩm định CV thông minh theo mô hình OKF, gợi ý thực tập và việc làm sát với thị trường thực tế',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body className="font-sans bg-background text-main min-h-screen">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
