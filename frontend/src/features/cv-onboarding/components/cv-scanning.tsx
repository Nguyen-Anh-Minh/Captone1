'use client';

import { FileText } from 'lucide-react';

const STEPS = ['Đọc nội dung tệp', 'Nhận diện kỹ năng', 'Tổng hợp học vấn, kinh nghiệm, chứng chỉ'];

/** "Đang quét CV": a page sketch with a scan line moving down and up, and which step the server is on. */
export function CvScanning({ fileName, step }: { fileName: string | null; step: 0 | 1 | 2 }) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center" role="status" aria-live="polite">
      <div className="relative h-[260px] w-[200px] overflow-hidden rounded-[12px] border border-sc-line bg-white shadow-card">
        <div className="space-y-2.5 p-5" aria-hidden="true">
          <div className="mx-auto h-10 w-10 rounded-full bg-sc-line" />
          <div className="mx-auto h-2.5 w-24 rounded bg-sc-line" />
          {[90, 70, 80, 60, 85, 50, 75, 65, 80, 55].map((w, i) => (
            <div key={i} className="h-2 rounded bg-sc-line/70" style={{ width: `${w}%` }} />
          ))}
        </div>
        <div className="pointer-events-none absolute inset-x-0 h-12 -translate-y-1/2 animate-scan-line bg-gradient-to-b from-transparent via-sc-primary/20 to-transparent" aria-hidden="true">
          <div className="absolute inset-x-0 top-1/2 h-[2px] bg-sc-primary shadow-[0_0_12px_2px_rgba(21,49,120,0.45)]" />
        </div>
      </div>
      <p className="mt-6 text-[18px] font-bold text-sc-ink">Đang quét CV…</p>
      {fileName && (
        <p className="mt-1 inline-flex max-w-full items-center gap-1.5 truncate text-[13px] text-sc-muted">
          <FileText className="h-4 w-4 shrink-0" aria-hidden="true" /> {fileName}
        </p>
      )}
      <ol className="mt-5 space-y-1.5 text-left text-[14px]">
        {STEPS.map((label, i) => (
          <li key={label} className={i < step ? 'text-sc-success-text' : i === step ? 'font-semibold text-sc-primary' : 'text-sc-muted'}>
            {i < step ? '✓' : i === step ? '•' : '○'} {label}
          </li>
        ))}
      </ol>
      <p className="mt-4 max-w-sm text-xs text-sc-muted">Thường mất dưới một phút. Bạn có thể rời trang, khi quay lại kết quả vẫn còn.</p>
    </div>
  );
}
