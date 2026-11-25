'use client';

import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Briefcase, Building2, Clock, FileText, Send, Users } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { DataTable, type Column } from '@/components/ui/data-table';
import { tokens } from '@/styles/tokens';
import { formatNumber } from '@/utils/format';
import { toneOf } from '@/utils/tone';
import { useAdminStats, useAiLogs, type AdminStats, type AiLogRow } from '../api/admin-stats-api';

const TILES: { key: keyof AdminStats; label: string; icon: typeof Users }[] = [
  { key: 'students', label: 'Sinh viên', icon: Users },
  { key: 'businesses', label: 'Nhà tuyển dụng', icon: Building2 },
  { key: 'publishedJobs', label: 'Tin đang tuyển', icon: Briefcase },
  { key: 'pendingJobs', label: 'Tin chờ duyệt', icon: Clock },
  { key: 'applications', label: 'Đơn ứng tuyển', icon: Send },
  { key: 'cvUploads', label: 'CV đã tải lên', icon: FileText },
];

const NAVY = tokens.colors.navy[800];
const BLUE = tokens.colors.primary.blue;
const AMBER = tokens.colors.match.mid.text;
const GREEN = tokens.colors.match.high.text;
const RED = tokens.colors.match.low.text;

/** Admin "Tổng quan": platform counters (AD-05) and AI activity of the last 7 days (AD-06). */
export function AdminDashboard() {
  const stats = useAdminStats();

  if (stats.isPending) return <LoadingSkeleton rows={3} />;
  if (stats.isError) return <ErrorState message={stats.error.message} onRetry={() => stats.refetch()} />;

  const s = stats.data;
  const usersData = [
    { name: 'Sinh viên', value: s.students, color: NAVY },
    { name: 'Nhà tuyển dụng', value: s.businesses, color: BLUE },
  ];
  const activity = [
    { name: 'Tin đang tuyển', value: s.publishedJobs, color: GREEN },
    { name: 'Tin chờ duyệt', value: s.pendingJobs, color: AMBER },
    { name: 'Đơn ứng tuyển', value: s.applications, color: NAVY },
    { name: 'CV tải lên', value: s.cvUploads, color: BLUE },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-6 gap-4">
        {TILES.map(({ key, label, icon: Icon }) => (
          <div key={key} className="rounded-2xl border border-sc-input-line/25 bg-white p-4 shadow-subtle transition-all hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(21,49,120,0.10)]">
            <div className="flex items-center gap-2 text-xs text-muted">
              <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${toneOf(label)}`}>
                <Icon className="h-4 w-4" strokeWidth={1.7} />
              </span>
              {label}
            </div>
            <p className="mt-2 text-2xl font-bold text-navy-800">{formatNumber(s[key])}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-[1fr_360px] gap-6">
        <ChartCard title="Hoạt động nền tảng">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={activity} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: '#F1F5F9' }} formatter={(v: number) => [formatNumber(v), 'Số lượng']} />
              <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={56} isAnimationActive={false}>
                {activity.map((d) => (
                  <Cell key={d.name} fill={d.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Cơ cấu người dùng">
          {s.students + s.businesses === 0 ? (
            <p className="py-20 text-center text-sm text-muted">Chưa có người dùng.</p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={usersData} dataKey="value" nameKey="name" innerRadius={60} outerRadius={90} paddingAngle={2} isAnimationActive={false}>
                  {usersData.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => formatNumber(v)} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      <AiActivity />
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-sc-input-line/25 bg-white shadow-[0_1px_3px_rgba(21,49,120,0.05)] p-5 shadow-subtle">
      <h2 className="mb-3 text-base font-semibold text-navy-800">{title}</h2>
      {children}
    </section>
  );
}

const AI_COLUMNS: Column<AiLogRow>[] = [
  { key: 'type', header: 'Loại yêu cầu', cell: (r) => <span className="font-medium">{r.type}</span> },
  { key: 'total', header: 'Tổng', align: 'right', cell: (r) => formatNumber(r.total) },
  {
    key: 'cache',
    header: 'Cache hit',
    align: 'right',
    cell: (r) => `${formatNumber(r.cacheHits)} (${r.total ? Math.round((r.cacheHits / r.total) * 100) : 0}%)`,
  },
  {
    key: 'failed',
    header: 'Lỗi',
    align: 'right',
    cell: (r) => <span className={r.failed > 0 ? 'font-semibold' : undefined} style={r.failed > 0 ? { color: RED } : undefined}>{formatNumber(r.failed)}</span>,
  },
  { key: 'latency', header: 'Độ trễ TB', align: 'right', cell: (r) => ms(r.avgLatencyMs) },
  { key: 'p50', header: 'Trung vị', align: 'right', cell: (r) => ms(r.p50LatencyMs) },
  { key: 'p95', header: 'p95', align: 'right', cell: (r) => ms(r.p95LatencyMs) },
  { key: 'queue', header: 'Chờ hàng đợi TB', align: 'right', cell: (r) => ms(r.avgQueueMs) },
];

/** Latency for people: "850 ms", "12,4 s". */
function ms(value: number | null) {
  if (value == null) return '—';
  return value < 1000 ? `${formatNumber(value)} ms` : `${(value / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} s`;
}

function AiActivity() {
  const logs = useAiLogs();
  return (
    <section className="space-y-3">
      <h2 className="text-base font-semibold text-navy-800">Hoạt động AI (7 ngày qua)</h2>
      <p className="text-xs text-sc-muted">Thời gian xử lý từng loại việc AI: trung vị là mức thường gặp, p95 là mức chậm nhất của 5% lượt chậm nhất. &quot;Chờ hàng đợi&quot; là thời gian việc nền nằm chờ trước khi được xử lý.</p>
      {logs.isPending ? (
        <LoadingSkeleton rows={2} />
      ) : logs.isError ? (
        <ErrorState message={logs.error.message} onRetry={() => logs.refetch()} />
      ) : logs.data.length === 0 ? (
        <EmptyState title="Chưa có lượt gọi AI nào trong 7 ngày qua" />
      ) : (
        <DataTable caption="Thống kê lượt gọi AI" columns={AI_COLUMNS} rows={logs.data} rowKey={(r) => r.type} />
      )}
    </section>
  );
}
