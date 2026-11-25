'use client';

import { Eye, ShieldCheck } from 'lucide-react';
import { ScCard } from '@/components/sc/card';
import { formatDateTime } from '@/utils/format';
import { useCvAccessLog } from '../api/cvs-api';

/** "Ai đã xem CV của tôi": every time an employer opened the CV file of one of the student's applications. */
export function CvAccessLog() {
  const log = useCvAccessLog();
  return (
    <ScCard className="p-5">
      <ShieldCheck className="h-6 w-6 text-sc-primary" strokeWidth={1.7} aria-hidden="true" />
      <h2 className="mt-2 text-[15px] font-bold text-sc-ink">Nhà tuyển dụng đã xem CV</h2>
      <p className="mt-1 text-xs leading-relaxed text-sc-muted">
        CV chỉ mở được qua đơn ứng tuyển của bạn, bằng liên kết hết hạn sau 5 phút. Mỗi lần mở đều được ghi lại.
      </p>
      {log.isPending && <p className="mt-3 text-xs text-sc-muted">Đang tải…</p>}
      {log.isError && <p className="mt-3 text-xs text-sc-muted">Chưa tải được danh sách.</p>}
      {log.isSuccess && log.data.length === 0 && <p className="mt-3 text-xs text-sc-muted">Chưa có nhà tuyển dụng nào mở CV của bạn.</p>}
      {log.isSuccess && log.data.length > 0 && (
        <ul className="mt-3 space-y-2.5">
          {log.data.slice(0, 8).map((e) => (
            <li key={`${e.at}-${e.versionNo}`} className="flex items-start gap-2 text-xs">
              <Eye className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sc-primary" aria-hidden="true" />
              <span>
                <span className="font-semibold text-sc-ink">{e.companyName ?? 'Nhà tuyển dụng'}</span>
                {e.jobTitle && <span className="text-sc-muted"> · {e.jobTitle}</span>}
                <span className="block text-sc-muted">{formatDateTime(e.at)} · {e.cvName} v{e.versionNo}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </ScCard>
  );
}
