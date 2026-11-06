import Link from 'next/link';
import { ArrowRight, Sparkles, UserRound } from 'lucide-react';
import { ScCard } from '@/components/sc/card';
import { ScFab } from '@/components/sc/fab';
import { CvManager } from '@/features/cvs/components/cv-manager';

export const metadata = { title: 'CV của tôi | Smart Career' };

/**
 * FE-1 — CV Management (UI Design Document v1.2, mục 2.1.10), nối API thật:
 * CV + phiên bản + trạng thái phân tích + tải xuống qua `features/cvs` (Core /cvs, BE-1).
 * "Mong muốn công việc" và "Kỹ năng" nằm ở Hồ sơ năng lực (/student/profile — GET/PUT /students/me/profile, skills),
 * không lưu tạm phía client nữa.
 */
export default function StudentCvPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-2xl font-extrabold text-sc-ink">CV của tôi</h1>
        <p className="mt-1 text-sm text-sc-muted">
          Tải CV để AI phân tích kỹ năng, tính độ phù hợp với từng việc làm và gợi ý lộ trình học.
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
        <CvManager />

        <aside className="space-y-4 lg:sticky lg:top-36 lg:self-start">
          <ScCard className="p-5">
            <UserRound className="h-6 w-6 text-sc-primary" strokeWidth={1.7} />
            <h2 className="mt-2 text-sm font-bold text-sc-ink">Hồ sơ năng lực & kỹ năng</h2>
            <p className="mt-1 text-xs leading-relaxed text-sc-muted">
              Vị trí mong muốn, ngành, địa điểm và kỹ năng (mức 1–5) dùng để tính độ phù hợp và lộ trình học.
            </p>
            <Link href="/student/profile" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-sc-primary hover:underline">
              Cập nhật hồ sơ <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </ScCard>
          <ScCard className="p-5">
            <Sparkles className="h-6 w-6 text-sc-primary" strokeWidth={1.7} />
            <h2 className="mt-2 text-sm font-bold text-sc-ink">Sau khi CV được phân tích</h2>
            <p className="mt-1 text-xs leading-relaxed text-sc-muted">
              Mở một việc làm để xem % phù hợp và kỹ năng còn thiếu, hoặc xem lộ trình học được gợi ý.
            </p>
            <div className="mt-3 flex gap-4">
              <Link href="/jobs" className="text-xs font-semibold text-sc-primary hover:underline">
                Tìm việc làm
              </Link>
              <Link href="/roadmap" className="text-xs font-semibold text-sc-primary hover:underline">
                Lộ trình học
              </Link>
            </div>
          </ScCard>
        </aside>
      </div>

      <ScFab />
    </div>
  );
}
