'use client';

import { useState, type FormEvent } from 'react';
import { Search } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { StatusBadge } from '@/components/feedback/status-badge';
import { useToast } from '@/components/feedback/toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Input, Select } from '@/components/ui/field';
import { Pagination } from '@/components/ui/pagination';
import type { Role } from '@/types/role';
import { formatDate, formatDateTime } from '@/utils/format';
import { USERS_PAGE_SIZE, useAdminUsers } from '../api/admin-users-api';
import { ROLE_BY_ID, ROLE_LABEL, type AdminUser, type UserQuery, type UserStatus } from '../types';
import { LockUserDialog } from './lock-user-dialog';
import { useUserAction } from './use-user-action';

/** Admin "Quản lý tài khoản": search, filter, approve / lock / unlock (AD-02, AD-03). */
export function UsersTable() {
  const [query, setQuery] = useState<UserQuery>({ page: 1 });
  const [search, setSearch] = useState('');
  const [locking, setLocking] = useState<AdminUser | null>(null);
  const users = useAdminUsers(query);
  const { run, isPending } = useUserAction();

  function onSearch(e: FormEvent) {
    e.preventDefault();
    setQuery((q) => ({ ...q, q: search.trim() || undefined, page: 1 }));
  }

  const columns: Column<AdminUser>[] = [
    {
      key: 'user',
      header: 'Người dùng',
      cell: (u) => (
        <div>
          <p className="font-semibold text-main">{u.fullName}</p>
          <p className="text-xs text-muted">{u.email}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Vai trò',
      cell: (u) => {
        const role = ROLE_BY_ID[u.roleId];
        return <Badge tone={role === 'ADMIN' ? 'primary' : 'neutral'}>{role ? ROLE_LABEL[role] : `#${u.roleId}`}</Badge>;
      },
    },
    { key: 'status', header: 'Trạng thái', cell: (u) => <StatusBadge kind="user" status={u.status} /> },
    { key: 'created', header: 'Ngày tạo', cell: (u) => <span className="text-xs">{formatDate(u.createdAt)}</span> },
    { key: 'login', header: 'Đăng nhập gần nhất', cell: (u) => <span className="text-xs">{formatDateTime(u.lastLoginAt)}</span> },
    {
      key: 'actions',
      header: <span className="sr-only">Thao tác</span>,
      align: 'right',
      cell: (u) => (
        <div className="flex justify-end gap-1.5">
          {u.status === 'PENDING' && (
            <Button size="sm" disabled={isPending} onClick={() => run(u, 'APPROVE')}>
              Duyệt
            </Button>
          )}
          {u.status === 'LOCKED' && (
            <Button size="sm" variant="secondary" disabled={isPending} onClick={() => run(u, 'UNLOCK')}>
              Mở khoá
            </Button>
          )}
          {u.status !== 'LOCKED' && ROLE_BY_ID[u.roleId] !== 'ADMIN' && (
            <Button size="sm" variant="ghost" className="text-danger hover:text-danger" onClick={() => setLocking(u)}>
              Khoá
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <form onSubmit={onSearch} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <label htmlFor="user-search" className="sr-only">
            Tìm theo tên hoặc email
          </label>
          <Input id="user-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm theo tên hoặc email" className="pl-9" />
        </div>
        <label htmlFor="user-role" className="sr-only">
          Vai trò
        </label>
        <Select
          id="user-role"
          className="w-48"
          value={query.role ?? ''}
          onChange={(e) => setQuery((q) => ({ ...q, role: (e.target.value || undefined) as Role | undefined, page: 1 }))}
        >
          <option value="">Tất cả vai trò</option>
          {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </Select>
        <label htmlFor="user-status" className="sr-only">
          Trạng thái
        </label>
        <Select
          id="user-status"
          className="w-44"
          value={query.status ?? ''}
          onChange={(e) => setQuery((q) => ({ ...q, status: (e.target.value || undefined) as UserStatus | undefined, page: 1 }))}
        >
          <option value="">Tất cả trạng thái</option>
          <option value="PENDING">Chờ duyệt</option>
          <option value="ACTIVE">Hoạt động</option>
          <option value="LOCKED">Đã khoá</option>
        </Select>
        <Button type="submit" variant="secondary">
          Tìm
        </Button>
      </form>

      {users.isPending ? (
        <LoadingSkeleton rows={5} className="[&>div]:h-14" />
      ) : users.isError ? (
        <ErrorState message={users.error.message} onRetry={() => users.refetch()} />
      ) : users.data.items.length === 0 ? (
        <EmptyState title="Không tìm thấy người dùng" description="Thử từ khoá hoặc bộ lọc khác." />
      ) : (
        <>
          <DataTable caption="Danh sách người dùng" columns={columns} rows={users.data.items} rowKey={(u) => u.id} />
          <Pagination
            page={query.page}
            size={USERS_PAGE_SIZE}
            total={users.data.total}
            onPageChange={(page) => setQuery((q) => ({ ...q, page }))}
          />
        </>
      )}

      <LockUserDialog user={locking} onClose={() => setLocking(null)} />
    </div>
  );
}

/** "Duyệt công ty": employer accounts waiting for approval. Approving also verifies their company on Core. */
export function PendingCompanies() {
  const [page, setPage] = useState(1);
  const toast = useToast();
  const users = useAdminUsers({ role: 'BUSINESS', status: 'PENDING', page });
  const { run, isPending } = useUserAction();
  const [rejecting, setRejecting] = useState<AdminUser | null>(null);

  if (users.isPending) return <LoadingSkeleton rows={3} className="[&>div]:h-16" />;
  if (users.isError) return <ErrorState message={users.error.message} onRetry={() => users.refetch()} />;
  if (users.data.items.length === 0) {
    return <EmptyState title="Không có công ty nào chờ duyệt" description="Tài khoản nhà tuyển dụng mới đăng ký sẽ xuất hiện tại đây." />;
  }

  const columns: Column<AdminUser>[] = [
    {
      key: 'owner',
      header: 'Người đăng ký',
      cell: (u) => (
        <div>
          <p className="font-semibold text-main">{u.fullName}</p>
          <p className="text-xs text-muted">{u.email}</p>
        </div>
      ),
    },
    { key: 'phone', header: 'Điện thoại', cell: (u) => u.phone ?? '—' },
    { key: 'created', header: 'Ngày đăng ký', cell: (u) => formatDate(u.createdAt) },
    {
      key: 'actions',
      header: <span className="sr-only">Thao tác</span>,
      align: 'right',
      cell: (u) => (
        <div className="flex justify-end gap-1.5">
          <Button size="sm" disabled={isPending} onClick={() => run(u, 'APPROVE', () => toast(`Đã duyệt công ty của ${u.fullName}.`, 'success'))}>
            Duyệt
          </Button>
          <Button size="sm" variant="ghost" className="text-danger hover:text-danger" onClick={() => setRejecting(u)}>
            Từ chối & khoá
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        Tên công ty chưa hiển thị vì API danh sách công ty chờ duyệt chưa có (FEATURE_MAP: TBD) — hiện duyệt theo tài khoản
        nhà tuyển dụng; duyệt tài khoản sẽ xác minh luôn công ty.
      </p>
      <DataTable caption="Công ty chờ duyệt" columns={columns} rows={users.data.items} rowKey={(u) => u.id} />
      <Pagination page={page} size={USERS_PAGE_SIZE} total={users.data.total} onPageChange={setPage} />
      <LockUserDialog user={rejecting} onClose={() => setRejecting(null)} title="Từ chối công ty và khoá tài khoản?" />
    </div>
  );
}
