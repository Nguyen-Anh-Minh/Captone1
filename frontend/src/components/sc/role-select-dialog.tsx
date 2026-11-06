'use client';

import { useRouter } from 'next/navigation';
import { X } from 'lucide-react';
import { ScButton } from '@/components/sc/button';

/**
 * FE-1 — Role Selection theo UI Design Document v1.2, mục 2.1.8:
 * modal nền trắng bo góc trên lớp overlay tối của Trang chủ;
 * "Chào bạn," (đậm) + "Vui lòng chọn nhóm phù hợp nhất với bạn." (xám);
 * 2 minh hoạ (nhà tuyển dụng / ứng viên) + nút "Tôi là nhà tuyển dụng" (primary)
 * và "Tôi là ứng viên" (outline). Hiện cho khách chưa đăng nhập khi vào trang chủ.
 */
export function ScRoleSelectDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();

  if (!open) return null;

  function close() {
    onClose();
  }

  function go(href: string) {
    onClose();
    router.push(href);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chọn nhóm của bạn"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="relative w-full max-w-xl rounded-[8px] bg-white p-6 shadow-modal sm:p-8">
        <button
          type="button"
          onClick={close}
          aria-label="Đóng"
          className="absolute right-3 top-3 rounded-[4px] p-1.5 text-sc-muted transition-colors hover:bg-sc-line/50 hover:text-sc-ink"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="text-center">
          <h2 className="text-xl font-extrabold text-sc-ink sm:text-2xl">Chào bạn,</h2>
          <p className="mt-1 text-sm text-sc-muted">Vui lòng chọn nhóm phù hợp nhất với bạn.</p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
          {/* Nhà tuyển dụng — minh hoạ người đàn ông vest */}
          <div className="flex flex-col items-center gap-3">
            <svg viewBox="0 0 120 120" className="h-32 w-32" aria-hidden="true">
              <circle cx="60" cy="60" r="56" fill="#D0E7FF" />
              {/* đầu */}
              <circle cx="60" cy="42" r="16" fill="#F2C9A9" />
              <path d="M44 40 C44 26 76 26 76 40 L76 36 C76 24 44 24 44 36 Z" fill="#3B3B44" />
              {/* thân vest */}
              <path d="M32 104 C32 76 46 66 60 66 C74 66 88 76 88 104 Z" fill="#153178" />
              <path d="M60 66 L54 76 L60 96 L66 76 Z" fill="#FFFFFF" />
              <path d="M54 76 L48 88 L56 90 Z" fill="#0C2973" />
              <path d="M66 76 L72 88 L64 90 Z" fill="#0C2973" />
              {/* cà vạt */}
              <path d="M60 76 L57 82 L60 92 L63 82 Z" fill="#D04848" />
            </svg>
            <ScButton variant="primary" fullWidth onClick={() => go('/employer')}>
              Tôi là nhà tuyển dụng
            </ScButton>
          </div>

          {/* Ứng viên — minh hoạ người phụ nữ cầm hồ sơ */}
          <div className="flex flex-col items-center gap-3">
            <svg viewBox="0 0 120 120" className="h-32 w-32" aria-hidden="true">
              <circle cx="60" cy="60" r="56" fill="#CBEAC7" />
              {/* tóc dài */}
              <path d="M40 44 C40 24 80 24 80 44 L80 66 L74 66 L74 46 C66 40 54 40 46 46 L46 66 L40 66 Z" fill="#5B4232" />
              {/* đầu */}
              <circle cx="60" cy="44" r="14" fill="#F2C9A9" />
              {/* thân áo */}
              <path d="M34 104 C34 78 46 68 60 68 C74 68 86 78 86 104 Z" fill="#5F9864" />
              {/* hồ sơ trong tay */}
              <rect x="74" y="82" width="22" height="16" rx="2" fill="#FFFFFF" stroke="#6F779C" strokeWidth="1.5" />
              <line x1="78" y1="87" x2="92" y2="87" stroke="#D0E7FF" strokeWidth="2" />
              <line x1="78" y1="91" x2="92" y2="91" stroke="#E0E0E0" strokeWidth="2" />
            </svg>
            <ScButton variant="outline" fullWidth onClick={() => go('/jobs')}>
              Tôi là ứng viên
            </ScButton>
          </div>
        </div>

        <p className="mt-5 text-center text-xs text-sc-muted">
          Bạn có thể đổi lựa chọn này bất cứ lúc nào.
        </p>
      </div>
    </div>
  );
}
