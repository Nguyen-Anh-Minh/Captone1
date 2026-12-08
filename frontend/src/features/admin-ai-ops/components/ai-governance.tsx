'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Archive, Plus } from 'lucide-react';
import { LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { ScBadge } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScField, ScInput, ScSelect } from '@/components/sc/field';
import { ScPanel } from '@/components/sc/page';
import { cn } from '@/utils/cn';
import { formatDateTime, formatNumber } from '@/utils/format';
import { useAiModels, useMatchFeedbackSummary, useRegisterAiModel, useRetireAiModel, type NewAiModel } from '../api/ai-ops-api';

const PURPOSE_LABEL: Record<string, string> = {
  CV_PARSE: 'Đọc CV', CV_HIGHLIGHTS: 'Tóm tắt CV', ASSISTANT: 'Trợ lý', ASSESSMENT: 'Bộ câu đánh giá',
  LEARNING_PLAN: 'Kế hoạch học', MATCHING: 'Chấm phù hợp', OTHER: 'Khác',
};
const RATING_LABEL = { TOO_HIGH: 'Quá cao', ABOUT_RIGHT: 'Hợp lý', TOO_LOW: 'Quá thấp' } as const;
const EMPTY: NewAiModel = { provider: '', model: '', modelVersion: '', promptVersion: '', purpose: 'CV_PARSE', note: '' };

/**
 * TC-AI-08 "Danh mục model AI": Admin registers approved provider / model / version / prompt version combinations (each
 * combination once, audited). A governance list: the AI Service reads its runtime model from its own settings, so the
 * panel also lists what the logs show running and flags anything not registered.
 */
export function AiModelRegistryPanel() {
  const q = useAiModels();
  const register = useRegisterAiModel();
  const retire = useRetireAiModel();
  const toast = useToast();
  const [form, setForm] = useState<NewAiModel>(EMPTY);
  const [open, setOpen] = useState(false);
  const set = (k: keyof NewAiModel, v: string) => setForm((f) => ({ ...f, [k]: v }));

  function submit(e: FormEvent) {
    e.preventDefault();
    const body = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]).filter(([, v]) => v !== '')) as NewAiModel;
    register.mutate(body, {
      onSuccess: () => { toast('Đã đăng ký model.', 'success'); setForm(EMPTY); setOpen(false); },
      onError: (err) => toast(err.message, 'danger'),
    });
  }

  return (
    <ScPanel title="Danh mục model AI"
      description="Các tổ hợp nhà cung cấp · model · phiên bản · phiên bản prompt đã được duyệt. Đây là danh mục quản trị; AI Service vẫn đọc model đang chạy từ cấu hình của nó, nên bảng dưới đối chiếu với nhật ký."
      actions={<ScButton variant="outline" className="h-9" onClick={() => setOpen((v) => !v)} leftIcon={<Plus className="h-4 w-4" />}>Đăng ký model</ScButton>}>
      {open && (
        <form onSubmit={submit} className="mb-5 grid grid-cols-1 gap-3 rounded-xl bg-sc-page p-4 sm:grid-cols-2 lg:grid-cols-3">
          <ScField label="Nhà cung cấp" htmlFor="m-provider"><ScInput id="m-provider" required value={form.provider} onChange={(e) => set('provider', e.target.value)} placeholder="Google" /></ScField>
          <ScField label="Model" htmlFor="m-model"><ScInput id="m-model" required value={form.model} onChange={(e) => set('model', e.target.value)} placeholder="gemini-2.0-flash" /></ScField>
          <ScField label="Phiên bản model" htmlFor="m-version"><ScInput id="m-version" value={form.modelVersion} onChange={(e) => set('modelVersion', e.target.value)} placeholder="001" /></ScField>
          <ScField label="Phiên bản prompt" htmlFor="m-prompt"><ScInput id="m-prompt" value={form.promptVersion} onChange={(e) => set('promptVersion', e.target.value)} placeholder="cv-highlights@2" /></ScField>
          <ScField label="Dùng cho" htmlFor="m-purpose">
            <ScSelect id="m-purpose" value={form.purpose} onChange={(e) => set('purpose', e.target.value)}>
              {Object.entries(PURPOSE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </ScSelect>
          </ScField>
          <ScField label="Ghi chú" htmlFor="m-note"><ScInput id="m-note" value={form.note} maxLength={300} onChange={(e) => set('note', e.target.value)} placeholder="Lý do duyệt, giới hạn dùng…" /></ScField>
          <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
            <ScButton type="submit" disabled={register.isPending}>{register.isPending ? 'Đang lưu…' : 'Lưu'}</ScButton>
            <ScButton type="button" variant="outline" onClick={() => setOpen(false)}>Huỷ</ScButton>
          </div>
          <p className="text-[12px] text-sc-muted sm:col-span-2 lg:col-span-3">Chỉ nhập tên (chữ, số, . _ - : /; phiên bản prompt có thể có @, vd. cv-highlights@2). Không nhập khoá API hay địa chỉ có chứa khoá.</p>
        </form>
      )}
      {q.isPending && <LoadingSkeleton rows={2} />}
      {q.isError && <p className="text-[13px] text-sc-danger-text">{q.error.message}</p>}
      {q.data && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="min-w-0 overflow-x-auto">
            <p className="mb-2 text-[13px] font-semibold text-sc-ink">Đã đăng ký</p>
            {q.data.models.length === 0 ? <p className="text-[13px] text-sc-muted">Chưa có model nào được đăng ký.</p> : (
              <table className="w-full min-w-[560px] text-[13px]">
                <thead className="text-left text-sc-muted"><tr><th className="py-1.5">Model</th><th>Prompt</th><th>Dùng cho</th><th>Trạng thái</th><th /></tr></thead>
                <tbody>
                  {q.data.models.map((m) => (
                    <tr key={m.id} className={cn('border-t border-sc-line', m.status === 'RETIRED' && 'text-sc-muted')}>
                      <td className="py-2"><span className="font-semibold">{m.provider}</span> · <span className="font-mono text-[12px]">{m.model}{m.modelVersion ? `@${m.modelVersion}` : ''}</span>
                        <span className="block text-[11px] text-sc-muted">{formatDateTime(m.createdAt)}{m.createdByName ? ` · ${m.createdByName}` : ''}</span></td>
                      <td className="font-mono text-[12px]">{m.promptVersion || '—'}</td>
                      <td>{PURPOSE_LABEL[m.purpose] ?? m.purpose}</td>
                      <td>{m.status === 'ACTIVE' ? <ScBadge kind="success">Đang duyệt</ScBadge> : <ScBadge icon={null}>Ngừng dùng</ScBadge>}</td>
                      <td className="text-right">
                        {m.status === 'ACTIVE' && (
                          <button type="button" disabled={retire.isPending} onClick={() => retire.mutate(m.id, { onError: (e) => toast(e.message, 'danger') })}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-semibold text-sc-muted hover:bg-sc-page hover:text-sc-danger-text">
                            <Archive className="h-3.5 w-3.5" aria-hidden="true" />Ngừng dùng
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <div className="min-w-0">
            <p className="mb-2 text-[13px] font-semibold text-sc-ink">Đang chạy theo nhật ký (30 ngày)</p>
            {q.data.running.length === 0 ? <p className="text-[13px] text-sc-muted">Nhật ký chưa ghi model nào.</p> : (
              <ul className="space-y-1.5 text-[13px]">
                {q.data.running.map((r) => (
                  <li key={`${r.providerModel}-${r.requestType}`} className="flex items-center justify-between gap-3 rounded-lg bg-sc-page px-3 py-2">
                    <span className="min-w-0"><span className="block truncate font-mono text-[12px]">{r.providerModel}</span>
                      <span className="text-[11px] text-sc-muted">{r.requestType} · {formatNumber(r.calls)} lượt</span></span>
                    {r.registered ? <ScBadge kind="success">Đã đăng ký</ScBadge> : <ScBadge kind="match" icon={null}>Chưa đăng ký</ScBadge>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </ScPanel>
  );
}

/** TC-JB-11: what students say about their match scores (never changes a score). */
export function MatchFeedbackPanel({ days }: { days: number }) {
  const q = useMatchFeedbackSummary(days);
  const total = q.data ? Object.values(q.data.counts).reduce((a, b) => a + b, 0) : 0;
  return (
    <ScPanel title="Phản hồi của sinh viên về điểm phù hợp" description="Sinh viên bấm Quá cao / Hợp lý / Quá thấp ở trang chi tiết tin. Dùng để xem lại cách chấm; không làm đổi điểm.">
      {q.isPending && <LoadingSkeleton rows={2} />}
      {q.isError && <p className="text-[13px] text-sc-danger-text">{q.error.message}</p>}
      {q.data && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            {(Object.keys(RATING_LABEL) as (keyof typeof RATING_LABEL)[]).map((k) => (
              <div key={k} className="rounded-xl bg-sc-page px-3 py-2 text-center">
                <p className="text-[12px] text-sc-muted">{RATING_LABEL[k]}</p>
                <p className={cn('text-[18px] font-bold', k === 'ABOUT_RIGHT' ? 'text-sc-success-text' : 'text-sc-primary')}>{formatNumber(q.data.counts[k])}</p>
              </div>
            ))}
          </div>
          {total === 0 && q.data.latest.length === 0 ? <p className="text-[13px] text-sc-muted">Chưa có phản hồi.</p> : (
            <ul className="divide-y divide-sc-line text-[13px]">
              {q.data.latest.map((f, i) => (
                <li key={i} className="flex flex-wrap items-start justify-between gap-2 py-2">
                  <span className="min-w-0">
                    {f.jobId ? <Link href={`/jobs/${f.jobId}`} className="font-semibold text-sc-primary hover:underline">{f.jobTitle ?? 'Tin tuyển dụng'}</Link> : <span className="font-semibold">Tin đã xoá</span>}
                    <span className="text-sc-muted"> · điểm {f.score ?? '—'}%{f.okfVersion ? ` (${f.okfVersion})` : ''} · {formatDateTime(f.feedbackAt)}</span>
                    {f.note && <span className="mt-0.5 block text-[12px] text-sc-ink">“{f.note}”</span>}
                  </span>
                  <ScBadge kind={f.rating === 'ABOUT_RIGHT' ? 'success' : 'match'} icon={null}>{RATING_LABEL[f.rating]}</ScBadge>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </ScPanel>
  );
}
