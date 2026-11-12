import Link from 'next/link';
import { BrandLogo } from '@/components/ui/brand-logo';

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

/** Footer as in the Figma file: brand + tagline on the left, three link columns, a rule and the platform name. */
/** Footer as in the Figma file (brand + tagline, three link columns, a rule, the platform name), at a corporate-site scale. */
export function ScPublicFooter() {
  return (
    <footer className="bg-sc-primary text-white">
      <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-10 px-4 pb-10 pt-14 sm:grid-cols-2 sm:px-6 lg:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))]">
        <div>
          <BrandLogo variant="light" size="md" label="Smart Career" />
          <p className="mt-4 max-w-sm text-[14px] leading-relaxed text-white/75">
            Kết nối tài năng - Kiến tạo tương lai.
            <br />
            AI chỉ gợi ý, quyết định vẫn phụ thuộc vào con người.
          </p>
        </div>

        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h3 className="text-[15px] font-bold">{col.title}</h3>
            <ul className="mt-4 space-y-3">
              {col.links.map((link) => (
                <li key={link.label}>
                  <Link href={link.href} className="text-[14px] text-white/75 transition-colors hover:text-white">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <div className="flex flex-col gap-2 border-t border-white/20 py-5 text-[13px] text-white/60 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Smart Career</p>
          <p>Smart Career &amp; Internship Platform</p>
        </div>
      </div>
    </footer>
  );
}
