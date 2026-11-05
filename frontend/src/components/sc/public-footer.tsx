import Link from 'next/link';
import { BrandLogo } from '@/components/ui/brand-logo';

/**
 * FE-1 — Footer theo UI Design Document v1.2, mục 2.1.3:
 * nền #153178, chữ trắng; 3 cột liên kết (Về chúng tôi / Hỗ trợ / Công cụ);
 * copyright 12px xám "Smart Career & Internship Platform".
 */
const COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: 'Về chúng tôi',
    links: [
      { label: 'Giới thiệu', href: '/' },
      { label: 'Tin tức', href: '/' },
      { label: 'Liên hệ', href: '/' },
    ],
  },
  {
    title: 'Hỗ trợ',
    links: [
      { label: 'Câu hỏi thường gặp', href: '/' },
      { label: 'Chính sách bảo mật', href: '/' },
      { label: 'Điều khoản sử dụng', href: '/' },
    ],
  },
  {
    title: 'Công cụ',
    links: [
      { label: 'Phân tích CV', href: '/student/cv' },
      { label: 'Lộ trình học', href: '/roadmap' },
      { label: 'Trợ lý AI', href: '/assistant' },
    ],
  },
];

export function ScPublicFooter() {
  return (
    <footer className="bg-sc-primary text-white">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div>
          <BrandLogo variant="light" size="sm" />
          <p className="mt-3 max-w-xs text-xs leading-relaxed text-white/70">
            Nền tảng kết nối việc làm, thực tập và định hướng nghề nghiệp cho sinh viên.
          </p>
        </div>

        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h3 className="text-sm font-bold uppercase tracking-wide">{col.title}</h3>
            <ul className="mt-3 space-y-2">
              {col.links.map((link) => (
                <li key={link.label}>
                  <Link href={link.href} className="text-[13px] text-white/80 transition-colors hover:text-white hover:underline">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="border-t border-white/15">
        <p className="mx-auto max-w-7xl px-4 py-4 text-xs text-white/60 sm:px-6">
          Smart Career &amp; Internship Platform
        </p>
      </div>
    </footer>
  );
}
