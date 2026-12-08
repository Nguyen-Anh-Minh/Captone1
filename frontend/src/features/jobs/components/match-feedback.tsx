'use client';

import { useState } from 'react';
import { MessageSquareText, ThumbsDown, ThumbsUp, TrendingDown } from 'lucide-react';
import { cn } from '@/utils/cn';
import { useMatchFeedback, useSendMatchFeedback, type MatchFeedbackRating } from '../api/jobs-api';

const OPTIONS: { value: MatchFeedbackRating; label: string; icon: typeof ThumbsUp }[] = [
  { value: 'TOO_HIGH', label: 'Quá cao', icon: ThumbsDown },
  { value: 'ABOUT_RIGHT', label: 'Hợp lý', icon: ThumbsUp },
  { value: 'TOO_LOW', label: 'Quá thấp', icon: TrendingDown },
];

/**
 * "Điểm này có hợp lý không?" (TC-JB-11): the student rates the score of their current CV for this job. Stored for the
 * Admin to review the scoring (/admin/ai-ops); it never changes the score or the ranking.
 */
export function MatchFeedback({ jobId }: { jobId: string }) {
  const current = useMatchFeedback(jobId, true);
  const send = useSendMatchFeedback(jobId);
  const [note, setNote] = useState('');
  const [noteOpen, setNoteOpen] = useState(false);
  const [thanks, setThanks] = useState(false);
  const chosen = send.variables?.rating ?? current.data?.rating ?? null;

  function rate(rating: MatchFeedbackRating, withNote?: string) {
    send.mutate({ rating, note: withNote }, { onSuccess: () => { setThanks(true); setNoteOpen(false); } });
  }

  return (
    <div className="space-y-2 border-t border-sc-line pt-3">
      <p className="text-[12px] font-semibold text-sc-ink">Điểm này có hợp lý với bạn không?</p>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Phản hồi về điểm phù hợp">
        {OPTIONS.map((o) => (
          <button key={o.value} type="button" aria-pressed={chosen === o.value} disabled={send.isPending}
            onClick={() => rate(o.value, note.trim() || undefined)}
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold transition-colors duration-fast disabled:opacity-60',
              chosen === o.value
                ? 'border-sc-primary bg-sc-primary text-white'
                : 'border-sc-line bg-white text-sc-ink hover:border-sc-primary hover:text-sc-primary',
            )}>
            <o.icon className="h-3.5 w-3.5" aria-hidden="true" />{o.label}
          </button>
        ))}
        <button type="button" onClick={() => setNoteOpen((v) => !v)} aria-expanded={noteOpen}
          className="inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-[12px] font-semibold text-sc-muted hover:text-sc-primary">
          <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />Thêm ghi chú
        </button>
      </div>
      {noteOpen && (
        <div className="space-y-2">
          <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2}
            aria-label="Ghi chú cho phản hồi" placeholder="Ví dụ: tôi đã có chứng chỉ này nhưng hệ thống chưa nhận ra"
            className="w-full rounded-xl border border-sc-line px-3 py-2 text-[13px] outline-none focus:border-sc-primary" />
          <p className="text-[11px] text-sc-muted">Chọn một mức ở trên để gửi kèm ghi chú.</p>
        </div>
      )}
      {send.isError && <p className="text-[12px] text-sc-danger-text">{send.error.message}</p>}
      {thanks && !send.isError && (
        <p className="text-[12px] text-sc-success-text" role="status">Cảm ơn bạn! Phản hồi đã được ghi nhận để nhóm xem lại cách chấm điểm.</p>
      )}
      {!thanks && current.data && (
        <p className="text-[11px] text-sc-muted">Bạn đã phản hồi trước đó; chọn lại để thay đổi.</p>
      )}
      <p className="text-[11px] text-sc-muted">Phản hồi không làm thay đổi điểm.</p>
    </div>
  );
}
