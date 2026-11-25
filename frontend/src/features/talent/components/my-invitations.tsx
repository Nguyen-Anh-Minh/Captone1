'use client';

import Link from 'next/link';
import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/utils/format';
import { useMyInvitations, useRespondInvitation } from '../api/talent-api';
import type { InvitationStatus } from '../types';

const STATUS: Record<InvitationStatus, { label: string; tone: 'warning' | 'success' | 'neutral' }> = {
  PENDING: { label: 'Chờ trả lời', tone: 'warning' },
  ACCEPTED: { label: 'Đã nhận lời', tone: 'success' },
  DECLINED: { label: 'Đã từ chối', tone: 'neutral' },
};

/** Invitations from employers who found the student in talent search. Hidden when there are none. */
export function MyInvitations() {
  const toast = useToast();
  const query = useMyInvitations();
  const respond = useRespondInvitation();

  if (query.isPending) return <LoadingSkeleton rows={1} />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => query.refetch()} />;
  if (query.data.length === 0) return null;

  return (
    <section className="mb-6 space-y-3">
      <h2 className="text-lg font-bold text-slate-900">Lời mời ứng tuyển</h2>
      <ul className="space-y-3">
        {query.data.map((inv) => (
          <li key={inv.id} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-slate-900">{inv.job?.title ?? 'Tin đã bị xoá'}</p>
                <p className="text-sm text-slate-600">{inv.job?.companyName} · {formatDate(inv.createdAt)}</p>
              </div>
              <Badge tone={STATUS[inv.status].tone}>{STATUS[inv.status].label}</Badge>
            </div>
            {inv.message && <p className="mt-2 text-sm text-slate-700">“{inv.message}”</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {inv.job && <Link href={`/jobs/${inv.job.id}`} className="text-sm font-semibold text-sc-primary hover:underline">Xem tin</Link>}
              {inv.status === 'PENDING' && (
                <>
                  <Button size="sm" loading={respond.isPending}
                    onClick={() => respond.mutate({ id: inv.id, decision: 'ACCEPTED' }, {
                      onSuccess: () => toast('Đã nhận lời. Nhà tuyển dụng sẽ thấy tên và email của bạn; hãy ứng tuyển để gửi CV.', 'success'),
                      onError: (e) => toast(e.message, 'danger'),
                    })}>Nhận lời</Button>
                  <Button size="sm" variant="outline" disabled={respond.isPending}
                    onClick={() => respond.mutate({ id: inv.id, decision: 'DECLINED' }, { onError: (e) => toast(e.message, 'danger') })}>Từ chối</Button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
