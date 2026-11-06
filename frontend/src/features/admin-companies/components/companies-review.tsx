'use client';

import { useState, type FormEvent } from 'react';
import { Search } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Textarea } from '@/components/ui/field';
import { Pagination } from '@/components/ui/pagination';
import { formatDate } from '@/utils/format';
import { cn } from '@/utils/cn';
import {
  COMPANIES_PAGE_SIZE,
  useAdminCompanies,
  useVerifyCompany,
  type AdminCompany,
  type CompanyQuery,
  type CompanyVerification,
} from '../api/admin-companies-api';

const TABS: { key: CompanyVerification; label: string }[] = [
  { key: 'PENDING', label: 'Chờ duyệt' },
  { key: 'VERIFIED', label: 'Đã duyệt' },
  { key: 'REJECTED', label: 'Đã từ chối' },
];
const MAX_REASON = 500;

/** Admin "Duyệt công ty" (AD-03.1) on GET /admin/companies + PATCH /admin/companies/:id/verification (BE-2). */
export function CompaniesReview() {
  const toast = useToast();
  const [query, setQuery] = useState<CompanyQuery>({ status: 'PENDING', page: 1 });
  const [search, setSearch] = useState('');
  const [rejecting, setRejecting] = useState<AdminCompany | null>(null);
  const [reason, setReason] = useState('');
  const companies = useAdminCompanies(query);
  const verify = useVerifyCompany();

  function approve(c: AdminCompany) {
    verify.mutate(
      { id: c.id, action: 'APPROVE' },
      { onSuccess: () => toast(`Đã duyệt "${c.name}". Nhà tuyển dụng có thể đăng nhập và đăng tin.`, 'success'), onError: (e) => toast(e.message, 'danger') },
    );
  }

  function reject() {
    if (!rejecting) return;
    if (!reason.trim()) return toast('Hãy nhập lý do từ chối.', 'danger');
    verify.mutate(
      { id: rejecting.id, action: 'REJECT', reason: reason.trim() },
      {
        onSuccess: () => {
          toast(`Đã từ chối "${rejecting.name}".`, 'success');
          setRejecting(null);
          setReason('');
        },
        onError: (e) => toast(e.message, 'danger'),
      },
    );
  }

  function onSearch(e: FormEvent) {
    e.preventDefault();
    setQuery((q) => ({ ...q, q: search.trim() || undefined, page: 1 }));
  }

  const columns: Column<AdminCompany>[] = [
    {
      key: 'company',
      header: 'Công ty',
      cell: (c) => (
        <div>
          <p className="font-semibold text-main">{c.name}</p>
          <p className="text-xs text-muted">{[c.industry, c.location, c.sizeRange].filter(Boolean).join(' · ') || '—'}</p>
        </div>
      ),
    },
    {
      key: 'owner',
      header: 'Người đăng ký',
      cell: (c) => (
        <div>
          <p className="text-main">{c.ownerName}</p>
          <p className="text-xs text-muted">{c.ownerEmail}</p>
        </div>
      ),
    },
    { key: 'created', header: 'Ngày đăng ký', cell: (c) => formatDate(c.createdAt) },
    {
      key: 'status',
      header: 'Trạng thái',
      cell: (c) => <Badge>{TABS.find((t) => t.key === c.verificationStatus)?.label ?? c.verificationStatus}</Badge>,
    },
    {
      key: 'actions',
      header: <span className="sr-only">Thao tác</span>,
      align: 'right',
      cell: (c) =>
        c.verificationStatus === 'PENDING' ? (
          <div className="flex justify-end gap-1.5">
            <Button size="sm" disabled={verify.isPending} onClick={() => approve(c)}>
              Duyệt
            </Button>
            <Button size="sm" variant="ghost" className="text-danger hover:text-danger" onClick={() => setRejecting(c)}>
              Từ chối
            </Button>
          </div>
        ) : null,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2" role="tablist" aria-label="Lọc công ty">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={query.status === t.key}
              onClick={() => setQuery({ status: t.key, page: 1, q: query.q })}
              className={cn(
                'rounded-full border px-4 py-1.5 text-xs font-medium transition-colors',
                query.status === t.key ? 'border-navy-800 bg-navy-800 text-white' : 'border-border bg-surface text-muted hover:text-main',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <form onSubmit={onSearch} className="flex gap-2">
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tên công ty hoặc email" aria-label="Tìm công ty" />
          <Button type="submit" variant="secondary" size="sm">
            <Search className="h-4 w-4" />
          </Button>
        </form>
      </div>

      {companies.isPending && <LoadingSkeleton rows={3} className="[&>div]:h-16" />}
      {companies.isError && <ErrorState message={companies.error.message} onRetry={() => companies.refetch()} />}
      {companies.isSuccess && companies.data.items.length === 0 && (
        <EmptyState title="Không có công ty nào" description="Công ty của nhà tuyển dụng mới đăng ký sẽ xuất hiện ở tab Chờ duyệt." />
      )}
      {companies.isSuccess && companies.data.items.length > 0 && (
        <>
          <DataTable caption="Danh sách công ty" columns={columns} rows={companies.data.items} rowKey={(c) => c.id} />
          <Pagination
            page={query.page}
            size={COMPANIES_PAGE_SIZE}
            total={companies.data.total}
            onPageChange={(page) => setQuery((q) => ({ ...q, page }))}
          />
        </>
      )}

      <Dialog
        open={rejecting !== null}
        onClose={() => setRejecting(null)}
        title="Từ chối công ty?"
        description={rejecting ? `"${rejecting.name}" — tài khoản chủ công ty sẽ giữ trạng thái chờ duyệt và không đăng nhập được.` : undefined}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setRejecting(null)}>
              Huỷ
            </Button>
            <Button variant="danger" disabled={verify.isPending} onClick={reject}>
              Từ chối
            </Button>
          </div>
        }
      >
        <Field label="Lý do" id="reject-reason" hint={`${reason.length}/${MAX_REASON}`} required>
          <Textarea id="reject-reason" maxLength={MAX_REASON} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </Dialog>
    </div>
  );
}
