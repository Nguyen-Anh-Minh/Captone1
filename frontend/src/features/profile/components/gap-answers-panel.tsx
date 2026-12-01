'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { MessageSquarePlus } from 'lucide-react';
import { useToast } from '@/components/feedback/toast';
import { skillTone } from '@/components/sc/match-explanation';
import type { MatchCriterion } from '@/types/match';
import { cn } from '@/utils/cn';
import {
  GAP_ANSWER_LABEL, gapKey, useDeleteGapAnswer, useGapAnswers, useSaveGapAnswer,
  type GapAnswer, type GapAnswerValue, type GapKind,
} from '../api/gap-answers-api';

export interface GapItem { kind: GapKind; item: string; required: boolean; hint: string }

/**
 * Requirements of one match explanation the student can answer for: job skills that are missing, only related, or
 * present but unverified, and degree / certificate / licence requirements that are not met. Same tones as the panel.
 */
export function gapItems(criteria: MatchCriterion[] | undefined | null): GapItem[] {
  const out: GapItem[] = [];
  for (const c of criteria ?? []) {
    for (const i of c.items) {
      const name = i.skill ?? i.name ?? '';
      if (!name) continue;
      if (c.criterion === 'skills') {
        const tone = skillTone(i);
        if (tone === 'MATCHED' && i.status !== 'VERIFICATION_REQUIRED') continue;
        out.push({ kind: 'SKILL', item: name, required: i.requirement === 'REQUIRED',
          hint: tone === 'MISSING' ? 'Chưa thấy trong CV' : tone === 'RELATED' ? 'Mới có kỹ năng liên quan' : 'Có trong CV, chưa xác minh mức' });
      } else if ((c.criterion === 'education' || c.criterion === 'certification') && i.status !== 'SATISFIED') {
        out.push({ kind: 'QUALIFICATION', item: name, required: i.requirement === 'REQUIRED', hint: 'Chưa thấy bằng chứng trong CV' });
      }
    }
  }
  return out.sort((a, b) => Number(b.required) - Number(a.required));
}

/**
 * Student, job detail: "Bổ sung thông tin cho nhà tuyển dụng". Decision 2026-11-28 (M8): the answer is the student's
 * own statement, shown to HR of jobs they apply to as "tự khai, chưa xác minh", and NEVER changes the match score.
 * To raise the score: add it to the CV or pass the skill assessment.
 */
export function GapAnswersPanel({ criteria }: { criteria: MatchCriterion[] | undefined | null }) {
  const items = useMemo(() => gapItems(criteria), [criteria]);
  const answers = useGapAnswers(items.length > 0);
  const [open, setOpen] = useState(false);
  if (!items.length) return null;
  const byKey = new Map((answers.data ?? []).map((a) => [`${a.kind}:${gapKey(a.item)}`, a]));
  const answered = items.filter((i) => byKey.has(`${i.kind}:${gapKey(i.item)}`)).length;

  return (
    <div className="rounded-xl border border-sc-line bg-white p-3">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 text-left">
        <span className="flex items-center gap-2 text-[13px] font-semibold text-sc-ink">
          <MessageSquarePlus className="h-4 w-4 text-sc-primary" aria-hidden="true" />
          Bổ sung thông tin cho nhà tuyển dụng
        </span>
        <span className="text-[12px] text-sc-muted">{answered}/{items.length} đã trả lời</span>
      </button>
      {open && (
        <div className="mt-2 space-y-2">
          <p className="text-[12px] text-sc-muted">
            Trả lời cho các yêu cầu hệ thống chưa thấy bằng chứng. Nhà tuyển dụng của tin bạn ứng tuyển sẽ thấy câu trả lời với nhãn
            &quot;tự khai, chưa xác minh&quot;. <b>Điểm phù hợp không thay đổi.</b> Muốn tăng điểm: bổ sung vào CV hoặc{' '}
            <Link href="/assessments" className="font-semibold text-sc-primary hover:underline">làm bài đánh giá kỹ năng</Link>.
          </p>
          <ul className="divide-y divide-sc-line">
            {items.map((i) => <GapRow key={`${i.kind}:${i.item}`} item={i} current={byKey.get(`${i.kind}:${gapKey(i.item)}`) ?? null} />)}
          </ul>
        </div>
      )}
    </div>
  );
}

function GapRow({ item, current }: { item: GapItem; current: GapAnswer | null }) {
  const save = useSaveGapAnswer();
  const del = useDeleteGapAnswer();
  const toast = useToast();
  const [answer, setAnswer] = useState<GapAnswerValue | null>(current?.answer ?? null);
  const [note, setNote] = useState(current?.note ?? '');
  const dirty = answer !== (current?.answer ?? null) || note.trim() !== (current?.note ?? '');
  const busy = save.isPending || del.isPending;

  return (
    <li className="space-y-1.5 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-sc-ink">
          {item.item}{item.required && <b className="text-sc-danger-text"> *</b>}
          <span className="ml-1.5 font-normal text-sc-muted">· {item.hint}</span>
        </span>
        <div className="flex gap-1" role="radiogroup" aria-label={`Trả lời cho ${item.item}`}>
          {(Object.keys(GAP_ANSWER_LABEL) as GapAnswerValue[]).map((v) => (
            <button key={v} type="button" role="radio" aria-checked={answer === v} disabled={busy} onClick={() => setAnswer(v)}
              className={cn('rounded-full border px-2.5 py-0.5 text-[12px] font-medium',
                answer === v ? 'border-sc-primary bg-sc-primary text-white' : 'border-sc-line text-sc-ink hover:border-sc-primary')}>
              {GAP_ANSWER_LABEL[v]}
            </button>
          ))}
        </div>
      </div>
      {answer && (
        <div className="flex flex-wrap items-center gap-2">
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} disabled={busy}
            placeholder={answer === 'HAVE' ? 'Ví dụ: dùng trong đồ án X, 6 tháng' : answer === 'LEARNING' ? 'Ví dụ: đang học khoá Y, xong tháng 1' : 'Ghi chú (không bắt buộc)'}
            aria-label={`Ghi chú cho ${item.item}`}
            className="min-w-[200px] flex-1 rounded-lg border border-sc-line px-2.5 py-1 text-[12px] outline-none focus:border-sc-primary" />
          <button type="button" disabled={busy || !dirty}
            onClick={() => save.mutate({ kind: item.kind, item: item.item, answer, note: note.trim() || null }, {
              onSuccess: () => toast('Đã lưu câu trả lời.', 'success'), onError: (e) => toast(e.message, 'danger'),
            })}
            className="rounded-lg bg-sc-primary px-3 py-1 text-[12px] font-semibold text-white disabled:opacity-40">Lưu</button>
          {current && (
            <button type="button" disabled={busy}
              onClick={() => del.mutate({ kind: item.kind, item: item.item }, {
                onSuccess: () => { setAnswer(null); setNote(''); toast('Đã xoá câu trả lời.', 'success'); },
                onError: (e) => toast(e.message, 'danger'),
              })}
              className="text-[12px] text-sc-muted hover:text-sc-danger-text">Xoá</button>
          )}
        </div>
      )}
    </li>
  );
}
