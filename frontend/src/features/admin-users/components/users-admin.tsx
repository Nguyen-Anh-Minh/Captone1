'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowDown, ArrowUp, ArrowUpDown, Download, Filter, Lock, LockOpen, RotateCcw, Search, Trash2, UserPlus, X,
} from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScInput, ScSelect } from '@/components/sc/field';
import { ScPage, ScPageTitle } from '@/components/sc/page';
import { Pagination } from '@/components/ui/pagination';
import { useCurrentUser } from '@/features/auth/api/auth-api';
import type { Role } from '@/types/role';
import { cn } from '@/utils/cn';
import { formatDate, formatDateTime, formatNumber, initialOf } from '@/utils/format';
import { toneOf } from '@/utils/tone';
import { downloadUsersCsv, useAdminUsers, useBulkUsers } from '../api/admin-users-api';
import {
  ROLE_LABEL, STATUS_LABEL, type AdminUser, type BulkAction, type UserQuery, type UserSort, type UserStatusFilter,
} from '../types';
import { ReasonDialog } from '@/components/sc/reason-dialog';
import { RoleBadge, UserStatusBadge } from './user-badges';
import { UserDrawer } from './user-drawer';
import { UserFormDialog } from './user-form-dialog';
import { UserRowMenu } from './user-row-menu';

const ROLES = Object.keys(ROLE_LABEL) as Role[];
const STATUSES = Object.keys(STATUS_LABEL) as UserStatusFilter[];
const BULK_MAX = 50;

function initialQuery(params: URLSearchParams): UserQuery {
  const role = params.get('role');
  const status = params.get('status');
  return {
    q: params.get('q') ?? undefined,
    role: ROLES.includes(role as Role) ? (role as Role) : undefined,
    status: STATUSES.includes(status as UserStatusFilter) ? (status as UserStatusFilter) : undefined,
    sort: 'createdAt', order: 'desc', page: 1, size: 20,
  };
}

/**
 * Admin "Quản lý người dùng" (MASTER PROMPT §22.4): search, filter, sort, paginate, create, edit, lock / unlock,
 * soft delete / restore, password-reset link, bounded bulk actions and CSV export. Every rule (self, last Admin,
 * version conflict, role change) is enforced by Core; the screen only hides what can never succeed.
 */
export function UsersAdmin() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const me = useCurrentUser();
  const [query, setQuery] = useState<UserQuery>(() => initialQuery(new URLSearchParams(params.toString())));
  const [search, setSearch] = useState(query.q ?? '');
  const [showFilters, setShowFilters] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(null);
  const [form, setForm] = useState<{ mode: 'create' } | { mode: 'edit'; id: string } | null>(params.get('create') === '1' ? { mode: 'create' } : null);
  const [bulk, setBulk] = useState<BulkAction | null>(null);
  const [exporting, setExporting] = useState(false);
  const users = useAdminUsers(query);
  const bulkMutation = useBulkUsers();

  const items = useMemo(() => users.data?.items ?? [], [users.data]);
  const pageIds = items.filter((u) => u.id !== me.data?.id).map((u) => u.id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selected.has(id));

  function patch(next: Partial<UserQuery>) {
    setQuery((q) => ({ ...q, ...next, page: next.page ?? 1 }));
    setSelected(new Set());
  }

  function onSearch(e: FormEvent) {
    e.preventDefault();
    patch({ q: search.trim() || undefined });
  }

  function sortBy(sort: UserSort) {
    patch({ sort, order: query.sort === sort && query.order === 'desc' ? 'asc' : 'desc', page: query.page });
  }

  function toggle(id: string) {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else if (n.size < BULK_MAX) n.add(id);
      else toast(`Tối đa ${BULK_MAX} tài khoản mỗi lần.`, 'danger');
      return n;
    });
  }

  function closeCreate() {
    setForm(null);
    if (params.get('create')) router.replace(pathname);
  }

  async function onExport() {
    setExporting(true);
    try {
      await downloadUsersCsv(query);
      toast('Đã tải danh sách CSV (tối đa 5 000 dòng theo bộ lọc hiện tại).', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Không xuất được CSV', 'danger');
    } finally {
      setExporting(false);
    }
  }

  async function runBulk(action: BulkAction, reason?: string) {
    const ids = [...selected];
    try {
      const out = await bulkMutation.mutateAsync({ ids, action, reason });
      const failed = out.results.filter((r) => !r.ok);
      toast(failed.length
        ? `Thành công ${out.succeeded}/${out.total}. Không thực hiện được: ${failed.map((f) => f.message).filter(Boolean).slice(0, 2).join('; ')}`
        : `Đã thực hiện cho ${out.succeeded} tài khoản.`, failed.length ? 'danger' : 'success');
      setSelected(new Set());
      setBulk(null);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Thao tác hàng loạt thất bại', 'danger');
    }
  }

  const activeFilters = [query.role, query.status, query.createdFrom, query.createdTo].filter(Boolean).length;

  return (
    <ScPage className="max-w-none space-y-5 lg:px-8">
      <ScPageTitle
        title="Quản lý người dùng"
        description="Tạo, chỉnh sửa, khoá, xoá mềm và khôi phục tài khoản. Mọi thao tác được ghi vào nhật ký hoạt động."
        actions={
          <>
            <ScButton variant="outline" onClick={onExport} disabled={exporting} leftIcon={<Download className="h-4 w-4" />}>
              {exporting ? 'Đang xuất…' : 'Xuất CSV'}
            </ScButton>
            <ScButton onClick={() => setForm({ mode: 'create' })} leftIcon={<UserPlus className="h-4 w-4" />}>Tạo người dùng</ScButton>
          </>
        }
      />

      <ScCard className="space-y-3 p-4">
        <form onSubmit={onSearch} className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sc-muted" aria-hidden="true" />
            <label htmlFor="adm-user-search" className="sr-only">Tìm theo tên hoặc email</label>
            <ScInput id="adm-user-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm theo tên hoặc email" className="pl-10" />
          </div>
          <label htmlFor="adm-user-role" className="sr-only">Vai trò</label>
          <ScSelect id="adm-user-role" className="w-48" value={query.role ?? ''} onChange={(e) => patch({ role: (e.target.value || undefined) as Role | undefined })}>
            <option value="">Tất cả vai trò</option>
            {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </ScSelect>
          <label htmlFor="adm-user-status" className="sr-only">Trạng thái</label>
          <ScSelect id="adm-user-status" className="w-44" value={query.status ?? ''} onChange={(e) => patch({ status: (e.target.value || undefined) as UserStatusFilter | undefined })}>
            <option value="">Mọi trạng thái (chưa xoá)</option>
            {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </ScSelect>
          <ScButton type="button" variant="outline" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters} leftIcon={<Filter className="h-4 w-4" />}>
            Ngày tạo{query.createdFrom || query.createdTo ? ' •' : ''}
          </ScButton>
          <ScButton type="submit">Tìm</ScButton>
          {(activeFilters > 0 || query.q) && (
            <button type="button" onClick={() => { setSearch(''); patch({ q: undefined, role: undefined, status: undefined, createdFrom: undefined, createdTo: undefined }); }}
              className="inline-flex h-10 items-center gap-1 rounded-[10px] px-3 text-[13px] font-semibold text-sc-muted hover:bg-sc-page hover:text-sc-primary">
              <X className="h-4 w-4" /> Xoá bộ lọc
            </button>
          )}
        </form>
        {showFilters && (
          <div className="flex flex-wrap items-end gap-3 border-t border-sc-line pt-3 animate-fade-up">
            <label className="text-[13px] text-sc-muted">Từ ngày
              <ScInput type="date" className="mt-1 w-44" value={query.createdFrom ?? ''} max={query.createdTo} onChange={(e) => patch({ createdFrom: e.target.value || undefined })} />
            </label>
            <label className="text-[13px] text-sc-muted">Đến ngày
              <ScInput type="date" className="mt-1 w-44" value={query.createdTo ?? ''} min={query.createdFrom} onChange={(e) => patch({ createdTo: e.target.value || undefined })} />
            </label>
          </div>
        )}
      </ScCard>

      {selected.size > 0 && (
        <div role="region" aria-label="Thao tác hàng loạt" className="sticky top-2 z-20 flex flex-wrap items-center gap-2 rounded-2xl border border-sc-primary/30 bg-sc-info-bg px-4 py-3 shadow-sm animate-fade-up">
          <span className="text-[14px] font-semibold text-sc-primary">Đã chọn {selected.size} tài khoản</span>
          <span className="text-[12px] text-sc-muted">(tối đa {BULK_MAX})</span>
          <div className="ml-auto flex flex-wrap gap-2">
            <ScButton variant="outline" onClick={() => setBulk('LOCK')} leftIcon={<Lock className="h-4 w-4" />}>Khoá</ScButton>
            <ScButton variant="outline" onClick={() => setBulk('UNLOCK')} leftIcon={<LockOpen className="h-4 w-4" />}>Mở khoá</ScButton>
            <ScButton variant="outline" onClick={() => setBulk('RESTORE')} leftIcon={<RotateCcw className="h-4 w-4" />}>Khôi phục</ScButton>
            <ScButton variant="danger" onClick={() => setBulk('DELETE')} leftIcon={<Trash2 className="h-4 w-4" />}>Xoá</ScButton>
            <button type="button" onClick={() => setSelected(new Set())} className="h-10 rounded-[10px] px-3 text-[13px] font-semibold text-sc-muted hover:text-sc-primary">Bỏ chọn</button>
          </div>
        </div>
      )}

      {users.isPending ? (
        <LoadingSkeleton rows={6} className="[&>div]:h-14" />
      ) : users.isError ? (
        <ErrorState message={users.error.message} onRetry={() => users.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState title="Không tìm thấy người dùng" description="Thử từ khoá hoặc bộ lọc khác." />
      ) : (
        <ScCard className={cn('overflow-hidden', users.isFetching && 'opacity-80')}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-[14px]">
              <caption className="sr-only">Danh sách người dùng, sắp xếp theo {query.sort} {query.order === 'asc' ? 'tăng dần' : 'giảm dần'}</caption>
              <thead className="bg-sc-page text-left text-[12px] font-semibold uppercase tracking-wide text-sc-muted">
                <tr>
                  <th scope="col" className="w-10 px-4 py-3">
                    <input type="checkbox" aria-label="Chọn tất cả trên trang" checked={allOnPage}
                      onChange={() => setSelected((s) => {
                        const n = new Set(s);
                        if (allOnPage) pageIds.forEach((id) => n.delete(id));
                        else pageIds.slice(0, BULK_MAX - n.size).forEach((id) => n.add(id));
                        return n;
                      })}
                      className="h-4 w-4 accent-sc-primary" />
                  </th>
                  <SortHeader label="Người dùng" sort="fullName" query={query} onSort={sortBy} />
                  <th scope="col" className="px-4 py-3">Vai trò</th>
                  <th scope="col" className="px-4 py-3">Trạng thái</th>
                  <th scope="col" className="px-4 py-3">Doanh nghiệp</th>
                  <SortHeader label="Ngày tạo" sort="createdAt" query={query} onSort={sortBy} />
                  <SortHeader label="Đăng nhập gần nhất" sort="lastLoginAt" query={query} onSort={sortBy} />
                  <th scope="col" className="px-4 py-3 text-right"><span className="sr-only">Thao tác</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sc-line">
                {items.map((u) => (
                  <UserRow key={u.id} user={u} self={u.id === me.data?.id} checked={selected.has(u.id)}
                    onCheck={() => toggle(u.id)} onOpen={() => setOpenId(u.id)} onEdit={() => setForm({ mode: 'edit', id: u.id })} />
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sc-line px-4 py-3">
            <div className="flex items-center gap-2 text-[13px] text-sc-muted">
              <span>{formatNumber(users.data.total)} tài khoản</span>
              <label htmlFor="adm-user-size" className="sr-only">Số dòng mỗi trang</label>
              <ScSelect id="adm-user-size" className="h-9 min-h-9 w-24 py-1" value={query.size} onChange={(e) => patch({ size: Number(e.target.value) as UserQuery['size'] })}>
                {[10, 20, 50].map((n) => <option key={n} value={n}>{n}/trang</option>)}
              </ScSelect>
            </div>
            <Pagination page={query.page} size={query.size} total={users.data.total} onPageChange={(page) => patch({ page })} />
          </div>
        </ScCard>
      )}

      <UserDrawer id={openId} selfId={me.data?.id} onClose={() => setOpenId(null)} onEdit={(id) => setForm({ mode: 'edit', id })} />
      {form && <UserFormDialog key={form.mode === 'edit' ? form.id : 'create'} mode={form.mode} id={form.mode === 'edit' ? form.id : null} selfId={me.data?.id}
        onClose={form.mode === 'create' ? closeCreate : () => setForm(null)} />}
      <ReasonDialog
        open={bulk !== null}
        title={bulk ? BULK_TITLE[bulk] : ''}
        message={`Áp dụng cho ${selected.size} tài khoản đã chọn. Mỗi tài khoản được xử lý riêng; tài khoản của bạn và quản trị viên cuối cùng sẽ bị từ chối.`}
        reasonRequired={bulk === 'LOCK'}
        reasonLabel={bulk === 'LOCK' ? 'Lý do khoá (bắt buộc, người dùng sẽ thấy)' : bulk === 'DELETE' ? 'Lý do xoá (không bắt buộc)' : undefined}
        danger={bulk === 'LOCK' || bulk === 'DELETE'}
        confirmLabel={bulk ? BULK_TITLE[bulk] : ''}
        loading={bulkMutation.isPending}
        onCancel={() => setBulk(null)}
        onConfirm={(reason) => bulk && runBulk(bulk, reason)}
      />
    </ScPage>
  );
}

const BULK_TITLE: Record<BulkAction, string> = {
  LOCK: 'Khoá tài khoản', UNLOCK: 'Mở khoá tài khoản', DELETE: 'Xoá tài khoản (xoá mềm)', RESTORE: 'Khôi phục tài khoản',
};

function SortHeader({ label, sort, query, onSort }: { label: string; sort: UserSort; query: UserQuery; onSort: (s: UserSort) => void }) {
  const active = query.sort === sort;
  const Icon = !active ? ArrowUpDown : query.order === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th scope="col" aria-sort={active ? (query.order === 'asc' ? 'ascending' : 'descending') : 'none'} className="px-4 py-3">
      <button type="button" onClick={() => onSort(sort)} className={cn('inline-flex items-center gap-1 uppercase hover:text-sc-primary', active && 'text-sc-primary')}>
        {label} <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </th>
  );
}

function UserRow({ user: u, self, checked, onCheck, onOpen, onEdit }: {
  user: AdminUser; self: boolean; checked: boolean; onCheck: () => void; onOpen: () => void; onEdit: () => void;
}) {
  return (
    <tr className={cn('transition-colors hover:bg-sc-page/70', checked && 'bg-sc-info-bg/50', u.deleted && 'text-sc-muted')}>
      <td className="px-4 py-3">
        <input type="checkbox" checked={checked} onChange={onCheck} disabled={self}
          aria-label={self ? 'Không thể chọn tài khoản của bạn' : `Chọn ${u.fullName}`} className="h-4 w-4 accent-sc-primary disabled:opacity-30" />
      </td>
      <td className="px-4 py-3">
        <button type="button" onClick={onOpen} className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sc-primary/40 rounded-lg">
          <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[13px] font-bold', toneOf(u.fullName))}>{initialOf(u.fullName)}</span>
          <span className="min-w-0">
            <span className="block truncate font-semibold text-sc-ink hover:text-sc-primary">{u.fullName}{self && <span className="ml-1.5 text-[11px] font-medium text-sc-muted">(bạn)</span>}</span>
            <span className="block truncate text-[12px] text-sc-muted">{u.email}</span>
          </span>
        </button>
      </td>
      <td className="px-4 py-3"><RoleBadge role={u.role} /></td>
      <td className="px-4 py-3"><UserStatusBadge user={u} /></td>
      <td className="max-w-[180px] truncate px-4 py-3 text-[13px]">{u.companyName ?? '—'}</td>
      <td className="px-4 py-3 text-[13px]">{formatDate(u.createdAt)}</td>
      <td className="px-4 py-3 text-[13px]">{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : 'Chưa đăng nhập'}</td>
      <td className="px-4 py-3 text-right"><UserRowMenu user={u} self={self} onOpen={onOpen} onEdit={onEdit} /></td>
    </tr>
  );
}
