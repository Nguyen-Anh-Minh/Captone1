'use client';

import { useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { Button } from '@/components/ui/button';
import { useBank, usePendingBanks, useReviewBank } from '../api/banks-api';

/** Admin review of AI-generated question banks: until approved, levels from them count as "chưa duyệt" in OKF. */
export function BankReview() {
  const query = usePendingBanks();
  const [open, setOpen] = useState<number | null>(null);

  if (query.isPending) return <LoadingSkeleton rows={3} />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => query.refetch()} />;
  if (query.data.length === 0) {
    return <EmptyState icon={<ClipboardCheck className="h-5 w-5" strokeWidth={1.5} />} title="Không có bộ câu chờ duyệt"
      description="Bộ câu AI soạn cho kỹ năng mới sẽ xuất hiện tại đây." />;
  }
  return (
    <ul className="space-y-3">
      {query.data.map((b) => (
        <li key={b.id} className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-semibold text-slate-900">{b.skill}</p>
              <p className="text-xs text-slate-500">{b.code} · v{b.version} · {b.generatedBy ?? 'AI'}</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => setOpen(open === b.id ? null : b.id)}>
              {open === b.id ? 'Thu gọn' : 'Xem câu hỏi'}
            </Button>
          </div>
          {open === b.id && <BankQuestions id={b.id} onDone={() => setOpen(null)} />}
        </li>
      ))}
    </ul>
  );
}

function BankQuestions({ id, onDone }: { id: number; onDone: () => void }) {
  const toast = useToast();
  const bank = useBank(id);
  const review = useReviewBank();

  if (bank.isPending) return <LoadingSkeleton rows={2} className="mt-3" />;
  if (bank.isError) return <ErrorState message={bank.error.message} onRetry={() => bank.refetch()} />;

  function act(action: 'approve' | 'retire') {
    review.mutate({ id, action }, {
      onSuccess: () => { toast(action === 'approve' ? 'Đã duyệt bộ câu.' : 'Đã ngừng dùng bộ câu.', 'success'); onDone(); },
      onError: (e) => toast(e.message, 'danger'),
    });
  }

  return (
    <div className="mt-4 space-y-3">
      <ol className="space-y-3">
        {bank.data.questions.map((q, i) => (
          <li key={q.id} className="rounded-lg bg-slate-50 p-3 text-sm">
            <p className="font-semibold">{i + 1}. [Level {q.level ?? '?'} · {q.competency}] {q.prompt}</p>
            {q.codeSnippet && <pre className="mt-2 overflow-x-auto rounded bg-slate-900 p-2 text-xs text-slate-100">{q.codeSnippet}</pre>}
            <ul className="mt-2 space-y-1">
              {q.options.map((o) => (
                <li key={o.key} className={o.key === q.answerKey ? 'font-semibold text-emerald-700' : 'text-slate-700'}>
                  {o.key}. {o.text}{o.key === q.answerKey ? ' ✓' : ''}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      <div className="flex gap-2">
        <Button size="sm" loading={review.isPending} onClick={() => act('approve')}>Duyệt bộ câu</Button>
        <Button size="sm" variant="danger" disabled={review.isPending} onClick={() => act('retire')}>Ngừng dùng</Button>
      </div>
    </div>
  );
}
