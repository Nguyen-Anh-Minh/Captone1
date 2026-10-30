import Link from 'next/link';
import { BrandLogo } from '@/components/ui/brand-logo';

export function PublicFooter() {
  return (
    <footer className="bg-[#162E6B] text-slate-300 text-xs mt-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          {/* Brand Info */}
          <div className="md:col-span-6 space-y-3">
            <BrandLogo variant="light" size="md" />
            <p className="text-slate-300 text-xs sm:text-sm max-w-sm leading-relaxed">
              Kết nối tài năng – Kiến tạo tương lai
            </p>
          </div>

          {/* Về chúng tôi */}
          <div className="md:col-span-3 space-y-2.5">
            <h4 className="font-bold text-white text-sm">Về chúng tôi</h4>
            <ul className="space-y-1.5 text-xs text-slate-300">
              <li>
                <Link href="/" className="hover:text-white transition-colors">
                  Giới thiệu
                </Link>
              </li>
              <li>
                <Link href="/skill-trends" className="hover:text-white transition-colors">
                  Tin tức
                </Link>
              </li>
              <li>
                <Link href="/jobs" className="hover:text-white transition-colors">
                  Liên hệ
                </Link>
              </li>
            </ul>
          </div>

          {/* Hỗ trợ */}
          <div className="md:col-span-3 space-y-2.5">
            <h4 className="font-bold text-white text-sm">Hỗ trợ</h4>
            <ul className="space-y-1.5 text-xs text-slate-300">
              <li>
                <Link href="/student" className="hover:text-white transition-colors">
                  Câu hỏi thường gặp
                </Link>
              </li>
              <li>
                <Link href="/" className="hover:text-white transition-colors">
                  Chính sách bảo mật
                </Link>
              </li>
              <li>
                <Link href="/" className="hover:text-white transition-colors">
                  Điều khoản sử dụng
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 border-t border-white/10 pt-5 text-right text-[11px] text-slate-400">
          <p>© 2026 Smart Career & Internship Platform</p>
        </div>
      </div>
    </footer>
  );
}
