'use client';

import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  AlertTriangle, ArrowRight, Briefcase, Building2, CheckCircle2, ClipboardCheck, FileText, FileWarning, GraduationCap,
  Inbox, Loader2, Lock, Send, ShieldCheck, Sparkles, UserPlus, Users, type LucideIcon,
} from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { APPLICATION_STATUS_LABEL, ScBadge, type ApplicationStatus } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScPage, ScPageTitle, ScPanel } from '@/components/sc/page';
import { DataTable, type Column } from '@/components/ui/data-table';
import { AUDIT_TARGET_LABEL, auditActionLabel } from '@/utils/audit-labels';
import { cn } from '@/utils/cn';
import { formatDateTime, formatNumber } from '@/utils/format';
import {
  useAdminStats, useAiLogs, useQueueDepths, type AdminStats, type AiLogRow, type StatsPeriod,
} from '../api/admin-stats-api';

const PERIODS: { days: StatsPeriod; label: string }[] = [
  { days: 7, label: '7 ngày' }, { days: 30, label: '30 ngày' }, { days: 90, label: '90 ngày' },
];

const NAVY = '#153178';
const SKY = '#5B8DEF';

/** Admin Control Center dashboard (MASTER PROMPT §22.3): every figure comes from GET /admin/stats, nothing is hard-coded. */
export function AdminDashboard() {
  const [days, setDays] = useState<StatsPeriod>(30);
  const stats = useAdminStats(days);

  return (
    <ScPage className="max-w-none space-y-6 lg:px-8">
      <ScPageTitle
        title="Tổng quan hệ thống"
        description="Số liệu trực tiếp từ cơ sở dữ liệu: người dùng, doanh nghiệp, tin tuyển dụng, CV và hoạt động quản trị."
        actions={
          <>
            <div role="group" aria-label="Khoảng thời gian" className="flex rounded-[10px] border border-sc-line bg-white p-1">
              {PERIODS.map((p) => (
                <button
                  key={p.days} type="button" onClick={() => setDays(p.days)} aria-pressed={days === p.days}
                  className={cn('h-8 rounded-lg px-3 text-[13px] font-semibold transition-colors',
                    days === p.days ? 'bg-sc-primary text-white' : 'text-sc-primary hover:bg-sc-surface/60')}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <ScButton href="/admin/users?create=1" leftIcon={<UserPlus className="h-4 w-4" />}>Tạo người dùng</ScButton>
          </>
        }
      />
      {stats.isPending ? (
        <LoadingSkeleton rows={4} className="[&>div]:h-28" />
      ) : stats.isError ? (
        <ErrorState message={stats.error.message} onRetry={() => stats.refetch()} />
      ) : (
        <div className={cn('space-y-6', stats.isFetching && 'opacity-90')}>
          <UserKpis s={stats.data} />
          <PlatformKpis s={stats.data} />
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Growth s={stats.data} />
            <Tasks s={stats.data} />
          </div>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Sectors s={stats.data} />
            <ApplicationStatuses s={stats.data} />
          </div>
          <RecentActivity s={stats.data} />
          <AiActivity />
          <Definitions />
        </div>
      )}
    </ScPage>
  );
}

/** A tile links to the filtered list when one exists; otherwise it is plain (no link to the page itself). */
interface Tile { label: string; value: number; hint: string; icon: LucideIcon; href?: string; tone: string }

function TileGrid({ tiles, cols }: { tiles: Tile[]; cols: string }) {
  return (
    <div className={cn('grid grid-cols-2 gap-4 md:grid-cols-3', cols)}>
      {tiles.map(({ label, value, hint, icon: Icon, href, tone }) => {
        const card = (
          <ScCard hoverable={!!href} className="h-full p-4 transition-transform group-hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0">
            <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl', tone)}>
              <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
            </span>
            <p className="mt-3 text-[13px] text-sc-muted">{label}</p>
            <p className="text-[28px] font-extrabold leading-tight text-sc-primary">{formatNumber(value)}</p>
            <p className="mt-0.5 truncate text-[12px] text-sc-muted">{hint}</p>
          </ScCard>
        );
        return href ? (
          <Link key={label} href={href} className="group rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sc-primary/40">{card}</Link>
        ) : <div key={label}>{card}</div>;
      })}
    </div>
  );
}

function UserKpis({ s }: { s: AdminStats }) {
  const tiles: Tile[] = [
    { label: 'Tổng người dùng', value: s.totalUsers, hint: `+${formatNumber(s.period.newUsers)} trong ${s.period.days} ngày`, icon: Users, href: '/admin/users', tone: 'bg-sc-tone-blue-bg text-sc-tone-blue-text' },
    { label: 'Sinh viên', value: s.students, hint: 'tài khoản chưa xoá', icon: GraduationCap, href: '/admin/users?role=STUDENT', tone: 'bg-sc-tone-indigo-bg text-sc-tone-indigo-text' },
    { label: 'Nhà tuyển dụng', value: s.businesses, hint: s.pendingUsers ? `${s.pendingUsers} tài khoản chờ duyệt` : 'không có tài khoản chờ duyệt', icon: Building2, href: '/admin/users?role=BUSINESS', tone: 'bg-sc-tone-teal-bg text-sc-tone-teal-text' },
    { label: 'Quản trị viên', value: s.admins, hint: 'theo quyền ADMIN', icon: ShieldCheck, href: '/admin/users?role=ADMIN', tone: 'bg-sc-tone-violet-bg text-sc-tone-violet-text' },
    { label: 'Đang hoạt động', value: s.activeUsers, hint: 'trạng thái ACTIVE', icon: CheckCircle2, href: '/admin/users?status=ACTIVE', tone: 'bg-sc-tone-green-bg text-sc-tone-green-text' },
    { label: 'Bị khoá', value: s.lockedUsers, hint: s.deletedUsers ? `${s.deletedUsers} tài khoản đã xoá mềm` : 'không có tài khoản đã xoá', icon: Lock, href: '/admin/users?status=LOCKED', tone: 'bg-sc-tone-rose-bg text-sc-tone-rose-text' },
  ];
  return <TileGrid tiles={tiles} cols="xl:grid-cols-6" />;
}

function PlatformKpis({ s }: { s: AdminStats }) {
  const tiles: Tile[] = [
    { label: 'Doanh nghiệp', value: s.companies, hint: `${s.verifiedCompanies} đã xác minh · ${s.pendingCompanies} chờ duyệt`, icon: Building2, href: '/admin/companies', tone: 'bg-sc-tone-blue-bg text-sc-tone-blue-text' },
    { label: 'Tin đang tuyển', value: s.publishedJobs, hint: `${s.totalJobs} tin · ${s.pendingJobs} chờ duyệt`, icon: Briefcase, href: '/admin/jobs?status=OPEN', tone: 'bg-sc-tone-indigo-bg text-sc-tone-indigo-text' },
    { label: 'Đơn ứng tuyển', value: s.applications, hint: `+${formatNumber(s.period.newApplications)} trong ${s.period.days} ngày`, icon: Send, tone: 'bg-sc-tone-teal-bg text-sc-tone-teal-text' },
    { label: 'CV xử lý thành công', value: s.cvParsed, hint: `${formatNumber(s.cvUploads)} phiên bản CV · ${s.cvProcessing} đang xử lý`, icon: FileText, tone: 'bg-sc-tone-green-bg text-sc-tone-green-text' },
    { label: 'CV xử lý thất bại', value: s.cvFailed, hint: `${s.period.cvFailed} trong ${s.period.days} ngày`, icon: FileWarning, tone: 'bg-sc-tone-rose-bg text-sc-tone-rose-text' },
    { label: 'Đánh giá & matching', value: s.assessments, hint: `${formatNumber(s.matches)} kết quả matching đã lưu`, icon: Sparkles, href: '/admin/assessment-banks', tone: 'bg-sc-tone-violet-bg text-sc-tone-violet-text' },
  ];
  return <TileGrid tiles={tiles} cols="xl:grid-cols-6" />;
}

function Growth({ s }: { s: AdminStats }) {
  const points = s.daily.map((p) => ({ ...p, label: `${p.day.slice(8, 10)}/${p.day.slice(5, 7)}` }));
  const total = points.reduce((n, p) => n + p.newUsers + p.newApplications, 0);
  return (
    <ScPanel title="Tăng trưởng người dùng và đơn ứng tuyển" description={`Theo ngày (UTC), ${s.period.days} ngày gần nhất`}>
      {total === 0 ? (
        <EmptyState icon={<Inbox className="h-6 w-6" />} title="Chưa có người dùng hoặc đơn mới trong khoảng này" description="Chọn khoảng thời gian dài hơn." />
      ) : (
        <div className="h-[260px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={points} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="adm-users" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={NAVY} stopOpacity={0.25} /><stop offset="100%" stopColor={NAVY} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E0E0E0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6F779C' }} tickLine={false} axisLine={false} minTickGap={16} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6F779C' }} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Area type="monotone" dataKey="newUsers" name="Người dùng mới" stroke={NAVY} strokeWidth={2} fill="url(#adm-users)" />
              <Area type="monotone" dataKey="newApplications" name="Đơn ứng tuyển" stroke={SKY} strokeWidth={2} fill="none" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </ScPanel>
  );
}

function Tasks({ s }: { s: AdminStats }) {
  const queues = useQueueDepths();
  const dead = queues.data?.reduce((n, q) => n + (q.dead ?? 0), 0) ?? 0;
  const rows: { label: string; value: number | null; href?: string; icon: LucideIcon; hint?: string }[] = [
    { label: 'Doanh nghiệp chờ duyệt', value: s.pendingCompanies, href: '/admin/companies', icon: Building2 },
    { label: 'Tin tuyển dụng chờ duyệt', value: s.pendingJobs, href: '/admin/moderation', icon: ClipboardCheck },
    { label: 'Tài khoản chờ duyệt', value: s.pendingUsers, href: '/admin/users?status=PENDING', icon: UserPlus },
    { label: `CV xử lý lỗi (${s.period.days} ngày)`, value: s.period.cvFailed, href: '/admin/ai-ops', icon: FileWarning, hint: 'Xem lý do và cho đọc lại ở Vận hành AI' },
    { label: 'Việc nền lỗi hẳn (DLQ)', value: queues.isSuccess ? dead : null, href: '#queues', icon: AlertTriangle },
  ];
  const open = rows.filter((r) => (r.value ?? 0) > 0).length;
  return (
    <ScPanel title="Việc cần xử lý" description={open ? `${open} nhóm việc đang chờ` : 'Không có việc tồn đọng'}>
      <ul className="divide-y divide-sc-line">
        {rows.map(({ label, value, href, icon: Icon, hint }) => {
          const body = (
            <>
              <Icon className="h-4 w-4 shrink-0 text-sc-muted" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-sc-ink">{label}</span>
                {hint && <span className="block text-[12px] text-sc-muted">{hint}</span>}
              </span>
              {value === null
                ? <Loader2 className="h-4 w-4 animate-spin text-sc-muted" aria-label="Đang tải" />
                : <ScBadge kind={value > 0 ? 'error' : 'success'} icon={null}>{formatNumber(value)}</ScBadge>}
              {href && <ArrowRight className="h-4 w-4 text-sc-muted" aria-hidden="true" />}
            </>
          );
          return (
            <li key={label}>
              {href ? (
                <Link href={href} className="flex items-center gap-3 rounded-lg py-3 text-[14px] transition-colors hover:bg-sc-page focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sc-primary/40">{body}</Link>
              ) : <div className="flex items-center gap-3 py-3 text-[14px]">{body}</div>}
            </li>
          );
        })}
      </ul>
      {queues.isSuccess && (
        <details id="queues" className="mt-3 text-[13px]">
          <summary className="cursor-pointer font-medium text-sc-primary">Chi tiết hàng đợi ({queues.data.length})</summary>
          <table className="mt-2 w-full text-[12px]">
            <thead className="text-left text-sc-muted"><tr><th className="py-1">Queue</th><th className="py-1 text-right">Đang chờ</th><th className="py-1 text-right">DLQ</th></tr></thead>
            <tbody>
              {queues.data.map((q) => (
                <tr key={q.queue} className="border-t border-sc-line">
                  <td className="py-1 font-mono">{q.queue}</td>
                  <td className="py-1 text-right">{q.ready ?? '—'}</td>
                  <td className={cn('py-1 text-right', q.dead ? 'font-semibold text-sc-danger-text' : '')}>{q.dead ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </ScPanel>
  );
}

function HorizontalBars({ data, empty }: { data: { name: string; total: number }[]; empty: string }) {
  if (!data.length) return <EmptyState title={empty} />;
  return (
    <div style={{ height: Math.max(180, data.length * 32) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E0E0E0" horizontal={false} />
          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#6F779C' }} tickLine={false} axisLine={false} />
          <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 12, fill: '#1F2A44' }} tickLine={false} axisLine={false} />
          <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
          <Bar dataKey="total" name="Số lượng" fill={NAVY} radius={[0, 6, 6, 0]} barSize={16} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function Sectors({ s }: { s: AdminStats }) {
  return (
    <ScPanel title="Phân bố ngành nghề" description="Tin đang tuyển theo ngành (bảng job_field_sectors)">
      <HorizontalBars data={s.jobsBySector.map((r) => ({ name: r.sector, total: r.total }))} empty="Chưa có tin đang tuyển" />
    </ScPanel>
  );
}

function ApplicationStatuses({ s }: { s: AdminStats }) {
  const data = s.applicationsByStatus.map((r) => ({
    name: APPLICATION_STATUS_LABEL[r.status as ApplicationStatus] ?? r.status, total: r.total,
  }));
  return (
    <ScPanel title="Đơn ứng tuyển theo trạng thái" description="Toàn hệ thống">
      <HorizontalBars data={data} empty="Chưa có đơn ứng tuyển" />
    </ScPanel>
  );
}

function RecentActivity({ s }: { s: AdminStats }) {
  return (
    <ScPanel
      title="Hoạt động quản trị gần đây"
      actions={<Link href="/admin/audit-logs" className="text-[13px] font-semibold text-sc-primary hover:underline">Xem nhật ký đầy đủ</Link>}
    >
      {s.recentActivity.length === 0 ? (
        <EmptyState title="Chưa có thao tác quản trị nào được ghi" />
      ) : (
        <ol className="space-y-3">
          {s.recentActivity.map((a, i) => (
            <li key={`${a.createdAt}-${i}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px]">
              <span className={cn('h-2 w-2 shrink-0 rounded-full', a.outcome === 'SUCCESS' ? 'bg-sc-success-text' : 'bg-sc-danger-text')} aria-hidden="true" />
              <span className="font-semibold text-sc-ink">{auditActionLabel(a.action)}</span>
              <span className="text-sc-muted">{AUDIT_TARGET_LABEL[a.targetType] ?? a.targetType}</span>
              {a.outcome !== 'SUCCESS' && <ScBadge kind="error" icon={null}>Bị từ chối</ScBadge>}
              <span className="ml-auto text-[12px] text-sc-muted">{a.actorName ?? 'Hệ thống'} · {formatDateTime(a.createdAt)}</span>
            </li>
          ))}
        </ol>
      )}
    </ScPanel>
  );
}

/** Latency for people: "850 ms", "12,4 s". */
function ms(value: number | null) {
  if (value == null) return '—';
  return value < 1000 ? `${formatNumber(value)} ms` : `${(value / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} s`;
}

const AI_COLUMNS: Column<AiLogRow>[] = [
  { key: 'type', header: 'Loại yêu cầu', cell: (r) => <span className="font-medium">{r.type}</span> },
  { key: 'total', header: 'Tổng', align: 'right', cell: (r) => formatNumber(r.total) },
  { key: 'cache', header: 'Cache hit', align: 'right', cell: (r) => `${formatNumber(r.cacheHits)} (${r.total ? Math.round((r.cacheHits / r.total) * 100) : 0}%)` },
  { key: 'failed', header: 'Lỗi', align: 'right', cell: (r) => <span className={r.failed > 0 ? 'font-semibold text-sc-danger-text' : undefined}>{formatNumber(r.failed)}</span> },
  { key: 'p50', header: 'Trung vị', align: 'right', cell: (r) => ms(r.p50LatencyMs) },
  { key: 'p95', header: 'p95', align: 'right', cell: (r) => ms(r.p95LatencyMs) },
  { key: 'queue', header: 'Chờ hàng đợi TB', align: 'right', cell: (r) => ms(r.avgQueueMs) },
];

function AiActivity() {
  const logs = useAiLogs();
  return (
    <ScPanel title="Hoạt động AI (7 ngày qua)" description="Trung vị là mức thường gặp; p95 là mức chậm của 5% lượt chậm nhất. Không ghi nội dung CV.">
      {logs.isPending ? <LoadingSkeleton rows={2} />
        : logs.isError ? <ErrorState message={logs.error.message} onRetry={() => logs.refetch()} />
          : logs.data.length === 0 ? <EmptyState title="Chưa có lượt gọi AI nào trong 7 ngày qua" />
            : <DataTable caption="Thống kê lượt gọi AI" columns={AI_COLUMNS} rows={logs.data} rowKey={(r) => r.type} />}
    </ScPanel>
  );
}

function Definitions() {
  const items: [string, ReactNode][] = [
    ['Người dùng', 'tài khoản chưa xoá mềm; "Bị khoá" = trạng thái LOCKED.'],
    ['CV', 'đếm theo phiên bản CV (mỗi lần tải lên là một phiên bản) và trạng thái xử lý.'],
    ['Đánh giá', 'bài đánh giá kỹ năng đã chấm; matching = kết quả chấm phù hợp đã lưu.'],
    ['Kỳ thời gian', 'chỉ áp dụng cho số "trong N ngày" và biểu đồ; các ô khác là tổng hiện tại.'],
  ];
  return (
    <details className="rounded-2xl border border-sc-line bg-white px-5 py-3 text-[13px] text-sc-muted">
      <summary className="cursor-pointer font-semibold text-sc-primary">Định nghĩa chỉ số</summary>
      <dl className="mt-2 space-y-1">
        {items.map(([k, v]) => <div key={k}><dt className="inline font-semibold text-sc-ink">{k}: </dt><dd className="inline">{v}</dd></div>)}
      </dl>
    </details>
  );
}
