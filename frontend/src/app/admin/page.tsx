'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Shield, Check, X, Search, FileText, AlertTriangle, Building2, UserCheck, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataTable } from '@/components/ui/data-table';
import { PageHeader } from '@/components/layout/page-header';
import { StatusBadge } from '@/components/feedback/status-badge';
import { useToast } from '@/components/feedback/toast';

export default function AdminDashboardPage() {
  const toast = useToast();
  const [pendingJobs, setPendingJobs] = useState([
    {
      id: 'job-101',
      title: 'Fresher AI / Python Engineer',
      company: 'VinAI Innovation Lab',
      submittedAt: '24/10/2026',
      salaryRange: '10.000.000 - 15.000.000 VNĐ',
      status: 'PENDING' as const,
    },
    {
      id: 'job-102',
      title: 'Thực tập sinh Lập trình Flutter',
      company: 'VNPay Digital',
      submittedAt: '23/10/2026',
      salaryRange: '5.000.000 - 8.000.000 VNĐ',
      status: 'PENDING' as const,
    },
    {
      id: 'job-103',
      title: 'Backend Golang Fresher',
      company: 'Giao Hàng Tiết Kiệm',
      submittedAt: '22/10/2026',
      salaryRange: '12.000.000 - 18.000.000 VNĐ',
      status: 'PENDING' as const,
    },
  ]);

  function approveJob(id: string) {
    setPendingJobs((prev) => prev.filter((j) => j.id !== id));
    toast('Đã duyệt và công bố tin tuyển dụng thành công lên sàn việc làm', 'success');
  }

  function rejectJob(id: string) {
    setPendingJobs((prev) => prev.filter((j) => j.id !== id));
    toast('Đã từ chối tin tuyển dụng và gửi phản hồi cho doanh nghiệp', 'danger');
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Quản trị Hệ thống & Kiểm duyệt Nền tảng"
        description="Kiểm duyệt tin tuyển dụng doanh nghiệp, giám sát dịch vụ thẩm định OKF và người dùng."
      />

      {/* Admin Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="rounded-card border border-border bg-surface p-4.5 shadow-subtle">
          <span className="text-xs font-semibold text-muted block">Tổng sinh viên đăng ký</span>
          <span className="text-2xl sm:text-3xl font-extrabold font-mono text-main block mt-1">2.480</span>
        </div>
        <div className="rounded-card border border-border bg-surface p-4.5 shadow-subtle">
          <span className="text-xs font-semibold text-muted block">Doanh nghiệp đã xác minh</span>
          <span className="text-2xl sm:text-3xl font-extrabold font-mono text-main block mt-1">116</span>
        </div>
        <div className="rounded-card border border-border bg-surface p-4.5 shadow-subtle">
          <span className="text-xs font-semibold text-muted block">Lượt thẩm định CV (24h)</span>
          <span className="text-2xl sm:text-3xl font-extrabold font-mono text-primary block mt-1">342</span>
        </div>
        <div className="rounded-card border border-border bg-surface p-4.5 shadow-subtle">
          <span className="text-xs font-semibold text-muted block">Tin tuyển dụng chờ duyệt</span>
          <span className="text-2xl sm:text-3xl font-extrabold font-mono text-amber-600 block mt-1">{pendingJobs.length}</span>
        </div>
      </div>

      {/* Pending Moderation Table */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-main">Tin tuyển dụng chờ phê duyệt</h2>
            <p className="text-xs text-muted">Đối soát tiêu chuẩn lương, kỹ năng OKF và tính minh bạch của tin đăng</p>
          </div>
          <span className="text-xs font-semibold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
            {pendingJobs.length} tin cần xử lý
          </span>
        </div>

        {pendingJobs.length === 0 ? (
          <Card className="p-8 text-center text-sm text-muted">
            <CheckCircle2 className="h-8 w-8 text-emerald-600 mx-auto mb-2" />
            <div className="font-semibold text-main">Hiện không còn tin tuyển dụng nào đang chờ phê duyệt.</div>
            <p className="text-xs text-muted mt-1">Tất cả tin đăng từ doanh nghiệp đã được xử lý xong.</p>
          </Card>
        ) : (
          <DataTable
            caption="Tin tuyển dụng chờ duyệt"
            stickyHeader
            columns={[
              {
                key: 'title',
                header: 'Vị trí đăng tuyển',
                cell: (r) => (
                  <div>
                    <span className="font-bold text-main block">{r.title}</span>
                    <span className="text-[11px] text-muted">Mã tin: #{r.id}</span>
                  </div>
                ),
              },
              {
                key: 'company',
                header: 'Doanh nghiệp',
                cell: (r) => <span className="text-slate-800 font-semibold">{r.company}</span>,
              },
              {
                key: 'salary',
                header: 'Mức phụ cấp đề xuất',
                cell: (r) => <span className="text-xs font-medium text-main">{r.salaryRange}</span>,
              },
              {
                key: 'submittedAt',
                header: 'Thời điểm nộp',
                cell: (r) => <span className="text-muted text-xs font-mono">{r.submittedAt}</span>,
              },
              {
                key: 'status',
                header: 'Trạng thái',
                cell: () => <StatusBadge kind="job" status="PENDING" />,
              },
              {
                key: 'actions',
                header: '',
                align: 'right',
                cell: (r) => (
                  <div className="flex items-center justify-end gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      className="bg-emerald-600 hover:bg-emerald-700 text-xs"
                      onClick={() => approveJob(r.id)}
                      leftIcon={<Check className="h-3.5 w-3.5" strokeWidth={2} />}
                    >
                      Phê duyệt
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      className="text-xs"
                      onClick={() => rejectJob(r.id)}
                      leftIcon={<X className="h-3.5 w-3.5" strokeWidth={2} />}
                    >
                      Từ chối
                    </Button>
                  </div>
                ),
              },
            ]}
            rows={pendingJobs}
            rowKey={(r) => r.id}
          />
        )}
      </div>
    </div>
  );
}
