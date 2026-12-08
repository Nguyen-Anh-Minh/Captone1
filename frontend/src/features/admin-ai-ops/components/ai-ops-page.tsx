'use client';

import { useState, type ReactNode } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Cpu, FileText, RefreshCw, Send, XCircle } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { ScBadge } from '@/components/sc/badge';
import { ScCard } from '@/components/sc/card';
import { ScSelect } from '@/components/sc/field';
import { ScPage, ScPageTitle, ScPanel } from '@/components/sc/page';
import { cn } from '@/utils/cn';
import { formatDateTime, formatNumber } from '@/utils/format';
import { useAiOps, useOkfConfig, useRetryCvParse, type AiOpsOverview } from '../api/ai-ops-api';
import { AiModelRegistryPanel, MatchFeedbackPanel } from './ai-governance';

const STATUS_LABEL: Record<string, string> = { UPLOADED: 'Chờ đọc', PARSING: 'Đang đọc', PARSED: 'Đã đọc', FAILED: 'Lỗi' };
const HIGHLIGHT_LABEL: Record<string, string> = {
  READY: 'AI tóm tắt xong', PENDING: 'Đang tóm tắt', FAILED: 'Tóm tắt lỗi', SKIPPED: 'Không gửi AI (theo cấu hình)', NONE: 'Không có',
};
const JOB_LABEL: Record<string, string> = { ASSESSMENT_BANK: 'Tạo bộ câu đánh giá', LEARNING_PLAN: 'Tạo kế hoạch học' };
const ms = (v: number | null) => (v == null ? '—' : v < 1000 ? `${v} ms` : `${(v / 1000).toFixed(1)} s`);
const pct = (v: number | null) => (v == null ? '—' : `${(v * 100).toFixed(1)}%`);
const ago = (iso: string | null) => {
  if (!iso) return null;
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return min < 60 ? `${min} phút` : `${Math.round(min / 60)} giờ`;
};

/**
 * Admin "Vận hành AI" (/admin/ai-ops): is the AI side of the platform healthy right now, and what needs a hand?
 * CV reading pipeline, outbox relay, RabbitMQ queues, background AI jobs, LLM usage and errors, AI Service health.
 * Numbers come from Core's own tables (refreshed every 30 s). One action: let a failed / stuck CV be read again.
 */
export function AiOpsPage() {
  const [days, setDays] = useState(7);
  const q = useAiOps(days);

  return (
    <ScPage className="max-w-none space-y-5 lg:px-8">
      <ScPageTitle
        title="Vận hành AI"
        description="Tình trạng đọc CV, hàng đợi xử lý nền, việc AI chạy nền và lượt gọi mô hình ngôn ngữ. Trang không hiển thị nội dung CV."
        actions={
          <label className="flex items-center gap-2 text-[13px] text-sc-muted">Khoảng thời gian
            <ScSelect className="w-36" value={days} onChange={(e) => setDays(Number(e.target.value))}>
              {[1, 7, 30, 90].map((d) => <option key={d} value={d}>{d === 1 ? '24 giờ qua' : `${d} ngày qua`}</option>)}
            </ScSelect>
          </label>
        }
      />
      {q.isPending && <LoadingSkeleton rows={4} />}
      {q.isError && <ErrorState title="Không tải được số liệu vận hành" message={q.error.message} onRetry={() => q.refetch()} />}
      {q.data && <Body d={q.data} />}
    </ScPage>
  );
}

function Body({ d }: { d: AiOpsOverview }) {
  const dead = d.queues.reduce((n, x) => n + (x.dead ?? 0), 0);
  const waiting = d.queues.reduce((n, x) => n + (x.ready ?? 0), 0);
  const unknownQueues = d.queues.every((x) => x.ready == null);
  const outboxLate = d.outbox.pending > 0 && d.outbox.oldestPendingAt && Date.now() - new Date(d.outbox.oldestPendingAt).getTime() > 5 * 60_000;

  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Health ok={d.aiService.ok} title="AI Service" icon={<Cpu className="h-5 w-5" />}
          value={d.aiService.ok ? `Hoạt động · ${ms(d.aiService.latencyMs)}` : 'Không kết nối được'}
          hint={d.aiService.ok ? undefined : d.aiService.detail ?? undefined} />
        <Health ok={!d.cv.stuck && (d.cv.failureRate ?? 0) < 0.1} title="Đọc CV" icon={<FileText className="h-5 w-5" />}
          value={`${formatNumber(d.cv.uploads)} lượt · lỗi ${pct(d.cv.failureRate)}`}
          hint={d.cv.stuck ? `${d.cv.stuck} CV kẹt quá ${d.stuckAfterMinutes} phút` : `p50 ${ms(d.cv.parseMs.p50)} · p95 ${ms(d.cv.parseMs.p95)}`} />
        <Health ok={!outboxLate} title="Outbox (Core → hàng đợi)" icon={<Send className="h-5 w-5" />}
          value={`${formatNumber(d.outbox.pending)} chờ gửi`}
          hint={d.outbox.pending ? `Cũ nhất ${ago(d.outbox.oldestPendingAt)} · thử tối đa ${d.outbox.maxAttempts} lần` : `${formatNumber(d.outbox.sentLast24h)} sự kiện đã gửi trong 24 giờ`} />
        <Health ok={!dead && !unknownQueues} title="Hàng đợi RabbitMQ" icon={<Activity className="h-5 w-5" />}
          value={unknownQueues ? 'Không đọc được' : `${formatNumber(waiting)} đang chờ`}
          hint={dead ? `${dead} việc lỗi hẳn (DLQ)` : 'Không có việc lỗi hẳn'} />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <ScPanel title="Đọc CV" description={`${d.days === 1 ? '24 giờ' : `${d.days} ngày`} qua · thời gian tính từ lúc tải lên đến khi đọc xong (${d.cv.parseMs.samples} mẫu)`}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(['PARSED', 'FAILED', 'PARSING', 'UPLOADED'] as const).map((s) => (
              <Mini key={s} label={STATUS_LABEL[s]} value={formatNumber(d.cv.byStatus[s] ?? 0)} danger={s === 'FAILED' && d.cv.byStatus[s] > 0} />
            ))}
          </div>
          <div className="mt-3 grid grid-cols-3 gap-3">
            <Mini label="p50" value={ms(d.cv.parseMs.p50)} />
            <Mini label="p95" value={ms(d.cv.parseMs.p95)} />
            <Mini label="Lâu nhất" value={ms(d.cv.parseMs.max)} />
          </div>
          {Object.keys(d.cv.highlights).length > 0 && (
            <div className="mt-4">
              <p className="mb-1.5 text-[13px] font-semibold text-sc-ink">Tóm tắt CV bằng AI (sau khi đọc)</p>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(d.cv.highlights).map(([k, v]) => (
                  <ScBadge key={k} kind={k === 'FAILED' ? 'error' : k === 'READY' ? 'success' : 'neutral'} icon={null}>{HIGHLIGHT_LABEL[k] ?? k}: {formatNumber(v)}</ScBadge>
                ))}
              </div>
            </div>
          )}
        </ScPanel>

        <ScPanel title="Việc AI chạy nền" description="Bộ câu đánh giá và kế hoạch học do AI tạo theo yêu cầu">
          {Object.keys(d.aiJobs.byType).length === 0 ? <EmptyState title="Chưa có việc nào trong khoảng này" /> : (
            <table className="w-full text-[13px]">
              <thead className="text-left text-sc-muted"><tr><th className="py-1.5">Loại</th><th className="py-1.5 text-right">Xong</th><th className="py-1.5 text-right">Đang chạy</th><th className="py-1.5 text-right">Lỗi</th></tr></thead>
              <tbody>
                {Object.entries(d.aiJobs.byType).map(([t, c]) => (
                  <tr key={t} className="border-t border-sc-line">
                    <td className="py-1.5">{JOB_LABEL[t] ?? t}</td>
                    <td className="py-1.5 text-right">{formatNumber(c.DONE)}</td>
                    <td className="py-1.5 text-right">{formatNumber(c.PENDING)}</td>
                    <td className={cn('py-1.5 text-right', c.FAILED ? 'font-semibold text-sc-danger-text' : '')}>{formatNumber(c.FAILED)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {d.aiJobs.recentFailures.length > 0 && (
            <ul className="mt-3 space-y-1.5 text-[12px]">
              {d.aiJobs.recentFailures.map((f, i) => (
                <li key={i} className="rounded-lg bg-sc-page px-3 py-2">
                  <span className="font-semibold">{JOB_LABEL[f.type] ?? f.type}</span> · <span className="font-mono">{f.refKey}</span> · {formatDateTime(f.createdAt)}
                  {f.error && <span className="block text-sc-muted">{f.error}</span>}
                </li>
              ))}
            </ul>
          )}
        </ScPanel>
      </div>

      <CvProblems d={d} />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <ScPanel title="Mô hình ngôn ngữ (LLM)" description="Chỉ các lượt thật sự gọi LLM; chi phí là số do hệ thống ghi nhận">
          {d.llm.length === 0 ? <EmptyState title="Không có lượt gọi LLM trong khoảng này" /> : (
            <table className="w-full text-[13px]">
              <thead className="text-left text-sc-muted"><tr><th className="py-1.5">Mô hình</th><th className="py-1.5 text-right">Lượt</th><th className="py-1.5 text-right">Lỗi</th><th className="py-1.5 text-right">Token vào / ra</th><th className="py-1.5 text-right">Chi phí</th></tr></thead>
              <tbody>
                {d.llm.map((m) => (
                  <tr key={m.model} className="border-t border-sc-line">
                    <td className="py-1.5 font-mono text-[12px]">{m.model}</td>
                    <td className="py-1.5 text-right">{formatNumber(m.calls)}</td>
                    <td className={cn('py-1.5 text-right', m.failed ? 'text-sc-danger-text' : '')}>{formatNumber(m.failed)}</td>
                    <td className="py-1.5 text-right">{formatNumber(m.tokensIn)} / {formatNumber(m.tokensOut)}</td>
                    <td className="py-1.5 text-right">${m.costUsd.toFixed(4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </ScPanel>

        <ScPanel title="Lỗi AI theo mã" description="Nhiều nhất trước; chi tiết từng lượt nằm trong log AI theo mã yêu cầu">
          {d.errors.length === 0 ? <EmptyState title="Không có lỗi trong khoảng này" /> : (
            <ul className="divide-y divide-sc-line text-[13px]">
              {d.errors.map((e) => (
                <li key={`${e.type}-${e.code}`} className="flex items-center justify-between py-2">
                  <span><span className="font-semibold">{e.type}</span> · <span className="font-mono text-[12px]">{e.code}</span></span>
                  <ScBadge kind="error" icon={null}>{formatNumber(e.count)}</ScBadge>
                </li>
              ))}
            </ul>
          )}
        </ScPanel>
      </div>

      <OkfConfigPanel />

      <AiModelRegistryPanel />

      <MatchFeedbackPanel days={d.days} />

      <ScPanel title="Hàng đợi" description="Số việc đang chờ và số việc lỗi hẳn (DLQ) của từng hàng đợi">
        <table className="w-full text-[13px]">
          <thead className="text-left text-sc-muted"><tr><th className="py-1.5">Hàng đợi</th><th className="py-1.5 text-right">Đang chờ</th><th className="py-1.5 text-right">DLQ</th></tr></thead>
          <tbody>
            {d.queues.map((x) => (
              <tr key={x.queue} className="border-t border-sc-line">
                <td className="py-1.5 font-mono text-[12px]">{x.queue}</td>
                <td className="py-1.5 text-right">{x.ready ?? '—'}</td>
                <td className={cn('py-1.5 text-right', x.dead ? 'font-semibold text-sc-danger-text' : '')}>{x.dead ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScPanel>
    </>
  );
}

function CvProblems({ d }: { d: AiOpsOverview }) {
  const retry = useRetryCvParse();
  const toast = useToast();
  return (
    <ScPanel title="CV cần xử lý" description={`CV đọc lỗi hoặc kẹt quá ${d.stuckAfterMinutes} phút (20 mới nhất, không giới hạn theo khoảng thời gian)`}>
      {d.cv.problems.length === 0 ? <EmptyState title="Không có CV lỗi hay bị kẹt" /> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-[13px]">
            <thead className="text-left text-sc-muted">
              <tr><th className="py-1.5">Sinh viên</th><th className="py-1.5">Trạng thái</th><th className="py-1.5">Lý do</th><th className="py-1.5">Tải lên</th><th className="py-1.5" /></tr>
            </thead>
            <tbody>
              {d.cv.problems.map((p) => (
                <tr key={p.id} className="border-t border-sc-line align-top">
                  <td className="py-2">{p.studentEmail ?? '—'}<span className="block text-[11px] text-sc-muted">bản {p.versionNo}</span></td>
                  <td className="py-2"><ScBadge kind={p.status === 'FAILED' ? 'error' : 'neutral'} icon={null}>{STATUS_LABEL[p.status] ?? p.status}</ScBadge></td>
                  <td className="max-w-[320px] py-2 text-sc-muted">{p.error ?? (p.status === 'FAILED' ? '—' : 'Chưa có kết quả')}</td>
                  <td className="py-2 whitespace-nowrap">{formatDateTime(p.uploadedAt)}</td>
                  <td className="py-2 text-right">
                    {p.retryable ? (
                      <button type="button" disabled={retry.isPending}
                        onClick={() => retry.mutate(p.id, {
                          onSuccess: () => toast('Đã đưa CV vào hàng đợi đọc lại.', 'success'),
                          onError: (e) => toast(e.message, 'danger'),
                        })}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-semibold text-sc-primary hover:bg-sc-surface/60 disabled:opacity-50">
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />Đọc lại
                      </button>
                    ) : <span className="text-[12px] text-sc-muted" title="Một tiến trình có thể vẫn đang đọc CV này">Đang xử lý</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </ScPanel>
  );
}

const CRITERION_LABEL: Record<string, string> = {
  skills: 'Kỹ năng', experience: 'Kinh nghiệm', education: 'Học vấn', certification: 'Chứng chỉ / giấy phép', domain: 'Chuyên môn ngành',
  assessment: 'Bài đánh giá (xác minh mức trong Kỹ năng)',
};

/** Scoring configuration in use: shown, never edited here (same CV + same job must always give the same score). */
function OkfConfigPanel() {
  const q = useOkfConfig();
  const e = q.data?.engine;
  return (
    <ScPanel title="Cấu hình chấm điểm OKF (chỉ xem)"
      description="Đổi trọng số là đổi mã nguồn và phiên bản OKF (nằm trong khoá cache), không chỉnh lúc chạy: cùng CV và cùng tin luôn ra cùng điểm.">
      {q.isPending && <LoadingSkeleton rows={2} />}
      {q.isError && <p className="text-[13px] text-sc-muted">Không đọc được cấu hình từ AI Service: {q.error.message}</p>}
      {q.data && !e && <p className="text-[13px] text-sc-muted">OKF chạy qua HTTP ({q.data.adapterVersion}); cấu hình nằm ở dịch vụ OKF.</p>}
      {q.data && e && (
        <div className="grid grid-cols-1 gap-5 text-[13px] lg:grid-cols-3">
          <div>
            <p className="font-semibold text-sc-ink">Phiên bản</p>
            <p className="mt-1">{e.version} <span className="text-sc-muted">· chạy trong AI Service ({q.data.mode})</span></p>
            <p className="text-sc-muted">Ontology {q.data.ontology.hash.slice(0, 10)} · {formatNumber(q.data.ontology.relations)} quan hệ kỹ năng</p>
            <p className="mt-3 font-semibold text-sc-ink">Trọng số tiêu chí</p>
            <ul className="mt-1 space-y-0.5">
              {Object.entries(e.criteriaWeights).map(([k, v]) => (
                <li key={k} className="flex justify-between gap-3"><span>{CRITERION_LABEL[k] ?? k}</span><b>{Math.round(v * 100)}%</b></li>
              ))}
            </ul>
            <p className="mt-1 text-[12px] text-sc-muted">Tiêu chí tin không yêu cầu thì bỏ, các trọng số còn lại chia lại cho đủ 100%.</p>
          </div>
          <div>
            <p className="font-semibold text-sc-ink">Độ tin cậy theo nguồn bằng chứng</p>
            <ul className="mt-1 space-y-0.5">
              {Object.entries(e.confidenceBySource).map(([k, v]) => (
                <li key={k} className="flex justify-between gap-3"><span>{e.sourceLabels[k] ?? k}</span><b>{v}</b></li>
              ))}
            </ul>
            <p className="mt-3 font-semibold text-sc-ink">Kỹ năng</p>
            <p className="mt-1">Bắt buộc {e.requirementWeights.REQUIRED} · ưu tiên {e.requirementWeights.PREFERRED}; có mặt chứng minh {Math.round(e.presenceShare * 100)}%, phần còn lại cần mức kỹ năng.</p>
          </div>
          <div>
            <p className="font-semibold text-sc-ink">Ngưỡng và quy tắc</p>
            <ul className="mt-1 space-y-0.5">
              <li>Thiếu dữ liệu khi độ phủ bằng chứng &lt; {Math.round(e.sufficiency.insufficientBelow * 100)}%; hạn chế khi &lt; {Math.round(e.sufficiency.limitedBelow * 100)}%</li>
              <li>Bằng chứng chưa xác minh tính {Math.round(e.unverifiedPrior * 100)}% trong điểm tạm tính</li>
              <li>Cần ≥ {e.minDomainSkills} kỹ năng của ngành mới coi là chuyên môn ngành</li>
              {Object.entries(e.relevanceRules).map(([k, v]) => <li key={k} className="font-mono text-[12px] text-sc-muted">{k} = {v}</li>)}
            </ul>
          </div>
        </div>
      )}
    </ScPanel>
  );
}

function Health({ ok, title, value, hint, icon }: { ok: boolean; title: string; value: string; hint?: string; icon: ReactNode }) {
  return (
    <ScCard className={cn('border-l-4 p-4', ok ? 'border-l-sc-success-text' : 'border-l-sc-danger-text')}>
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-[13px] font-semibold text-sc-muted">{icon}{title}</span>
        {ok ? <CheckCircle2 className="h-4 w-4 text-sc-success-text" aria-label="Ổn" /> : (
          value === 'Không kết nối được' ? <XCircle className="h-4 w-4 text-sc-danger-text" aria-label="Lỗi" /> : <AlertTriangle className="h-4 w-4 text-sc-danger-text" aria-label="Cần chú ý" />
        )}
      </div>
      <p className="mt-2 text-[17px] font-bold text-sc-ink">{value}</p>
      {hint && <p className="mt-0.5 text-[12px] text-sc-muted">{hint}</p>}
    </ScCard>
  );
}

function Mini({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  return (
    <div className="rounded-xl bg-sc-page px-3 py-2 text-center">
      <p className="text-[12px] text-sc-muted">{label}</p>
      <p className={cn('text-[18px] font-bold', danger ? 'text-sc-danger-text' : 'text-sc-primary')}>{value}</p>
    </div>
  );
}
