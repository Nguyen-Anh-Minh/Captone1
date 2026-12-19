'use client';

import { useMemo, useState } from 'react';
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowDownRight, ArrowUpRight, Database, Info, Minus, Sparkles } from 'lucide-react';
import { ScPageTitle, ScPanel } from '@/components/sc/page';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { SECTORS } from '@/config/sectors';
import { useSessionRole } from '@/hooks/use-session-role';
import { cn } from '@/utils/cn';
import { type Forecast, type TrendRow, type Trends, useMarketForMe, useMarketTrends, useSkillForecast } from '../api/market-api';

const pct = (v: number | undefined, d = 1) => (v == null ? '—' : `${(v * 100).toFixed(d)}%`);
const unitOf = (g: 'week' | 'month') => (g === 'week' ? 'tuần' : 'tháng');
const periodLabel = (p: string, g: 'week' | 'month') =>
  g === 'week' ? `Tuần ${new Date(`${p}T00:00:00`).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}` : `T${p.slice(5, 7)}/${p.slice(0, 4)}`;

const LABEL: Record<TrendRow['label'], { text: string; cls: string; Icon: typeof ArrowUpRight }> = {
  RISING: { text: 'Đang tăng', cls: 'bg-sc-success-bg text-sc-success-text', Icon: ArrowUpRight },
  DECLINING: { text: 'Đang giảm', cls: 'bg-rose-50 text-rose-700', Icon: ArrowDownRight },
  STABLE: { text: 'Ổn định', cls: 'bg-sc-surface text-sc-ink', Icon: Minus },
  INSUFFICIENT: { text: 'Chưa đủ dữ liệu', cls: 'bg-sc-surface text-sc-muted', Icon: Minus },
};
const CONFIDENCE: Record<'HIGH' | 'MEDIUM' | 'LOW', string> = { HIGH: 'Độ tin cậy cao', MEDIUM: 'Độ tin cậy vừa', LOW: 'Độ tin cậy thấp' };

/**
 * OBJ-09 Trend Intelligence + OBJ-10 Future Skill Demand. Every number on this page is computed from real, dated job
 * postings of a public dataset (migration 0040), never from sample figures: share of postings that mention a skill per
 * week/month, a significance-tested trend label, and a linear forecast with its 95 % interval.
 */
export function SkillTrendsPage() {
  const role = useSessionRole();
  const isCandidate = role === 'STUDENT';
  const [sector, setSector] = useState('Công nghệ thông tin');
  const trends = useMarketTrends(sector);
  const forMe = useMarketForMe(isCandidate, sector);
  const [picked, setPicked] = useState<string | null>(null);
  const focus = picked ?? trends.data?.rising[0]?.skill ?? trends.data?.top[0]?.skill ?? null;

  return (
    <div className="space-y-6">
      <ScPageTitle
        title="Xu hướng kỹ năng"
        description="Kỹ năng nào đang được tuyển nhiều lên, ít đi, và dự báo vài kỳ tới, tính từ tin tuyển dụng thật có ngày đăng. Đây là thống kê để tham khảo khi chọn kỹ năng học tiếp, không phải lời khuyên chắc chắn."
        actions={
          <label className="flex items-center gap-2 text-[13px] text-sc-ink">
            Nhóm ngành
            <select value={sector} onChange={(e) => { setSector(e.target.value); setPicked(null); }}
              className="rounded-xl border border-sc-border bg-white px-3 py-2 text-[13px]">
              <option value="">Tất cả</option>
              {SECTORS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
        }
      />

      {trends.isLoading && <LoadingSkeleton rows={4} />}
      {trends.isError && <ErrorState message={trends.error instanceof Error ? trends.error.message : 'Không tải được thống kê thị trường.'} onRetry={() => { void trends.refetch(); }} />}
      {trends.data && <DatasetStrip data={trends.data} />}
      {trends.data && sector && trends.data.datedSector && sector !== trends.data.datedSector && (
        <p className="flex items-start gap-2 rounded-xl bg-sc-info-bg px-4 py-3 text-[13px] text-sc-primary">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Dữ liệu tin có ngày đăng hiện chỉ có ngành {trends.data.datedSector} (TopCV IT 2026). Với {sector}, hệ thống chỉ tính trên các kỹ năng
          thuộc ngành này; nếu chưa đủ tin theo thời gian thì để trống thay vì đưa số của ngành khác.
        </p>
      )}

      {isCandidate && forMe.data && forMe.data.suggestions.length > 0 && (
        <ScPanel title={<span className="inline-flex items-center gap-2"><Sparkles className="h-5 w-5" aria-hidden="true" /> Gợi ý cho bạn</span>}
          description={`Kỹ năng đang tăng trong nhóm ngành ${forMe.data.sector ?? 'của bạn'} mà hồ sơ của bạn chưa có, kèm dự báo ${unitOf(forMe.data.granularity)} tới.`}>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {forMe.data.suggestions.map((s) => (
              <button key={s.skill} type="button" onClick={() => setPicked(s.skill)}
                className="rounded-2xl border border-sc-border p-4 text-left transition hover:border-sc-primary">
                <div className="flex items-center justify-between gap-2">
                  <b className="text-[15px] text-sc-title">{s.skill}</b>
                  <TrendBadge row={s} />
                </div>
                <p className="mt-1 text-[12px] text-sc-muted">
                  {pct(s.previousShare)} → {pct(s.recentShare)} số tin ({s.relativeChange != null ? `${s.relativeChange > 0 ? '+' : ''}${Math.round(s.relativeChange * 100)}%` : '—'})
                </p>
                {s.forecast?.status === 'OK' && (
                  <p className="mt-1 text-[12px] text-sc-ink">
                    Dự báo: {pct(s.forecast.points.at(-1)?.share)} (khoảng {pct(s.forecast.points.at(-1)?.low)}–{pct(s.forecast.points.at(-1)?.high)}) · {CONFIDENCE[s.forecast.confidence]}
                  </p>
                )}
              </button>
            ))}
          </div>
          {forMe.data.inDemandYouHave.length > 0 && (
            <p className="mt-4 text-[13px] text-sc-ink">
              Kỹ năng bạn đã có và đang được tuyển nhiều: {forMe.data.inDemandYouHave.map((r) => `${r.skill} (${pct(r.series.at(-1)?.share)})`).join(', ')}.
            </p>
          )}
        </ScPanel>
      )}

      {trends.data && (trends.data.top.length === 0 ? (
        <EmptyState title="Chưa đủ dữ liệu theo thời gian cho nhóm ngành này"
          description={`Cần ít nhất ${trends.data.thresholds.minPeriodPostings} tin mỗi kỳ và ${trends.data.thresholds.minSkillMentions} tin nhắc tới một kỹ năng. Đây là giới hạn của dữ liệu hiện có, không có nghĩa ngành này không có nhu cầu.`} />
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-3">
            <TrendList title="Đang tăng" rows={trends.data.rising} empty="Không kỹ năng nào tăng rõ rệt" onPick={setPicked} focus={focus} />
            <TrendList title="Đang giảm" rows={trends.data.declining} empty="Không kỹ năng nào giảm rõ rệt" onPick={setPicked} focus={focus} />
            <TrendList title="Được tuyển nhiều nhất" rows={trends.data.top.slice(0, 10)} empty="—" onPick={setPicked} focus={focus} />
          </div>
          {focus && <ForecastPanel skill={focus} trends={trends.data} />}
          {trends.data.emerging.length > 0 && (
            <ScPanel title="Kỹ năng mới nổi" description="Đang tăng nhưng chưa có trong từ điển kỹ năng của SCIP — ứng viên để Admin bổ sung.">
              <div className="flex flex-wrap gap-2">
                {trends.data.emerging.map((r) => (
                  <span key={r.skill} className="rounded-full bg-sc-info-bg px-3 py-1 text-[12px] font-semibold text-sc-primary">
                    {r.skill} · +{Math.round((r.relativeChange ?? 0) * 100)}%
                  </span>
                ))}
              </div>
            </ScPanel>
          )}
          <MethodNote data={trends.data} />
        </>
      ))}
    </div>
  );
}

function DatasetStrip({ data }: { data: Trends }) {
  const g = unitOf(data.granularity);
  const total = data.periodTotals.reduce((s, p) => s + p.postings, 0);
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border border-sc-border bg-white px-5 py-3 text-[13px] text-sc-ink">
      <Database className="h-4 w-4 text-sc-primary" aria-hidden="true" />
      {data.datasets.map((d) => (
        <span key={d.code}>
          <b>{d.name}</b>
          <span className="text-sc-muted"> ({d.kind === 'SIGNALS' ? 'tín hiệu theo thời gian' : `${(d.rows ?? 0).toLocaleString('vi-VN')} tin tuyển dụng`})</span>
          {d.license && <> · giấy phép {d.license}</>}
          {d.sha256 && <> · <span className="font-mono text-[12px]" title={`SHA-256 của tệp đã nhập: ${d.sha256}`}>SHA-256 {d.sha256.slice(0, 12)}…</span></>}
          {d.periodStart && d.periodEnd && <> · {new Date(d.periodStart).toLocaleDateString('vi-VN')} – {new Date(d.periodEnd).toLocaleDateString('vi-VN')}</>}
          {d.sourceUrl && <> · <a href={d.sourceUrl} target="_blank" rel="noreferrer noopener" className="text-sc-primary hover:underline">nguồn</a></>}
        </span>
      ))}
      <span>{total.toLocaleString('vi-VN')} tin có ngày đăng · {data.periods.length} {g} dùng được</span>
    </div>
  );
}

function TrendBadge({ row }: { row: TrendRow }) {
  const l = LABEL[row.label];
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold', l.cls)}>
      <l.Icon className="h-3 w-3" aria-hidden="true" /> {l.text}
    </span>
  );
}

function TrendList({ title, rows, empty, onPick, focus }: {
  title: string; rows: TrendRow[]; empty: string; onPick: (s: string) => void; focus: string | null;
}) {
  const max = Math.max(0.0001, ...rows.map((r) => r.series.at(-1)?.share ?? 0));
  return (
    <ScPanel title={title}>
      {rows.length === 0 ? <p className="text-[13px] text-sc-muted">{empty}</p> : (
        <ul className="space-y-2">
          {rows.map((r) => {
            const last = r.series.at(-1)?.share ?? 0;
            return (
              <li key={r.skill}>
                <button type="button" onClick={() => onPick(r.skill)} aria-pressed={focus === r.skill}
                  className={cn('w-full rounded-xl px-3 py-2 text-left transition hover:bg-sc-surface', focus === r.skill && 'bg-sc-info-bg')}>
                  <span className="flex items-center justify-between gap-2 text-[13px]">
                    <b className="truncate text-sc-title">{r.skill}</b>
                    <span className="shrink-0 text-sc-ink">
                      {pct(last)}
                      {r.relativeChange != null && r.label !== 'STABLE' && (
                        <span className={r.relativeChange > 0 ? 'ml-1 text-sc-success-text' : 'ml-1 text-rose-700'}>
                          {r.relativeChange > 0 ? '+' : ''}{Math.round(r.relativeChange * 100)}%
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="mt-1 block h-1.5 rounded-full bg-sc-surface">
                    <span className="block h-1.5 rounded-full bg-sc-primary" style={{ width: `${(last / max) * 100}%` }} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </ScPanel>
  );
}

function ForecastPanel({ skill, trends }: { skill: string; trends: Trends }) {
  const fc = useSkillForecast([skill]);
  const f: Forecast | undefined = fc.data?.forecasts[skill];
  const g = trends.granularity;
  const chart = useMemo(() => {
    if (!f || f.status !== 'OK') return [];
    const hist = f.history.map((h) => ({ period: periodLabel(h.period, g), actual: +(h.share * 100).toFixed(2) }));
    const last = f.history.at(-1);
    const bridge = last ? [{ ...hist.at(-1)!, forecast: +(last.share * 100).toFixed(2), band: [+(last.share * 100).toFixed(2), +(last.share * 100).toFixed(2)] }] : [];
    return [...hist.slice(0, -1), ...bridge,
      ...f.points.map((p) => ({ period: periodLabel(p.period, g), forecast: +(p.share * 100).toFixed(2), band: [+(p.low * 100).toFixed(2), +(p.high * 100).toFixed(2)] }))];
  }, [f, g]);

  return (
    <ScPanel title={`Dự báo nhu cầu: ${skill}`}
      description={`Tỷ lệ tin tuyển dụng nhắc tới ${skill} theo ${unitOf(g)}; đường nét đứt là dự báo, vùng mờ là khoảng 95%.`}>
      {fc.isLoading && <LoadingSkeleton rows={2} />}
      {f?.status === 'INSUFFICIENT' && (
        <p className="flex items-start gap-2 text-[13px] text-sc-muted"><Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{f.reason} — hệ thống không đưa ra con số khi dữ liệu quá mỏng.</p>
      )}
      {f?.status === 'OK' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chart} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
                <CartesianGrid stroke="#E7ECF3" vertical={false} />
                <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} unit="%" />
                <Tooltip formatter={(v) => (Array.isArray(v) ? `${v[0]}% – ${v[1]}%` : `${v}%`)} />
                <Area dataKey="band" name="Khoảng 95%" stroke="none" fill="#1F4E8C" fillOpacity={0.12} />
                <Line dataKey="actual" name="Thực tế" stroke="#1F4E8C" strokeWidth={2} dot={{ r: 3 }} />
                <Line dataKey="forecast" name="Dự báo" stroke="#1F4E8C" strokeWidth={2} strokeDasharray="5 4" dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-3 text-[13px] text-sc-ink">
            <p><b className="text-sc-title">{f.direction === 'UP' ? 'Xu hướng tăng' : f.direction === 'DOWN' ? 'Xu hướng giảm' : 'Chưa thấy hướng rõ'}</b> · {CONFIDENCE[f.confidence]}</p>
            <ul className="list-disc space-y-1 pl-5">{f.signals.map((s) => <li key={s}>{s}</li>)}</ul>
            <p className="text-[12px] text-sc-muted">{f.uncertainty}</p>
          </div>
        </div>
      )}
    </ScPanel>
  );
}

function MethodNote({ data }: { data: Trends }) {
  const t = data.thresholds;
  return (
    <details className="group text-[12px] leading-relaxed text-sc-muted">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 font-semibold text-sc-primary hover:underline">
        <Info className="h-4 w-4" aria-hidden="true" /> Cách tính
      </summary>
      <p className="mt-2">
      Cách tính: nhu cầu = tỷ lệ tin nhắc tới kỹ năng trong kỳ (không dùng số tin tuyệt đối). “Đang tăng/giảm” chỉ khi thay đổi ≥ {Math.round(t.relativeChange * 100)}%
      và có ý nghĩa thống kê (kiểm định hai tỷ lệ, p &lt; {t.pValue}). Kỳ có dưới {t.minPeriodPostings} tin bị bỏ; kỹ năng có dưới {t.minSkillMentions} tin được ghi “chưa đủ dữ liệu”
      ({data.insufficient}/{data.skills} kỹ năng). Dữ liệu chỉ có {data.periods.length} kỳ nên ít kỹ năng vượt được cả hai ngưỡng; kỹ năng không đạt thì không bị gắn nhãn tăng/giảm.
      Dự báo: hồi quy tuyến tính trên tỷ lệ, khoảng dự báo 95%. Phương pháp {data.method}.
      </p>
    </details>
  );
}
