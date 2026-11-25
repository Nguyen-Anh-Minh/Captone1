'use client';

import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { Badge } from '@/components/ui/badge';
import { useQueueDepths } from '../api/admin-stats-api';

/** Background work health: a dead-lettered message is work that failed after every retry. */
export function QueueHealth() {
  const query = useQueueDepths();
  if (query.isPending) return <LoadingSkeleton rows={2} />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => query.refetch()} />;
  const dead = query.data.reduce((n, q) => n + (q.dead ?? 0), 0);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-900">Hàng đợi xử lý nền</h2>
        <Badge tone={dead ? 'danger' : 'success'}>{dead ? `${dead} việc lỗi hẳn (DLQ)` : 'Không có việc lỗi'}</Badge>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-sm">
          <thead className="text-left text-slate-500">
            <tr><th className="py-2">Queue</th><th className="py-2">Đang chờ</th><th className="py-2">Lỗi hẳn (DLQ)</th></tr>
          </thead>
          <tbody>
            {query.data.map((q) => (
              <tr key={q.queue} className="border-t border-slate-100">
                <td className="py-2 font-mono text-xs">{q.queue}</td>
                <td className="py-2">{q.ready ?? '—'}</td>
                <td className={q.dead ? 'py-2 font-semibold text-rose-700' : 'py-2'}>{q.dead ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-slate-500">Tìm nguyên nhân bằng mã yêu cầu (traceId) trong log: docker compose logs core ai | Select-String &lt;traceId&gt;</p>
    </section>
  );
}
