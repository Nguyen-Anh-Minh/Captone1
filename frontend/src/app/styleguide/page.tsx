'use client';

import { useState } from 'react';
import { ArrowRight, Check, Download, FileText, Plus, Search, Trash2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, Input, Select, Textarea, Checkbox } from '@/components/ui/field';
import { Badge } from '@/components/ui/badge';
import { MatchBadge } from '@/components/ui/match-badge';
import { DataTable } from '@/components/ui/data-table';
import { Tabs } from '@/components/ui/tabs';
import { Dialog, ConfirmDialog } from '@/components/ui/dialog';
import { LoadingSkeleton, EmptyState, ErrorState } from '@/components/feedback/states';
import { StatusBadge } from '@/components/feedback/status-badge';
import { useToast } from '@/components/feedback/toast';

export default function StyleguidePage() {
  const [activeTab, setActiveTab] = useState('components');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const toast = useToast();

  const sampleRows = [
    { id: '1', role: 'Frontend Intern', company: 'FPT Software', match: 92, status: 'PUBLISHED' },
    { id: '2', role: 'Data Analyst Fresher', company: 'VNG Corporation', match: 68, status: 'PUBLISHED' },
    { id: '3', role: 'Backend Node.js Intern', company: 'Tiki Corp', match: 42, status: 'CLOSED' },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 space-y-12">
      {/* Header */}
      <div className="border-b border-border pb-6 bg-surface p-6 rounded-card shadow-subtle">
        <span className="text-xs font-bold uppercase tracking-wider text-primary">Enterprise Design System</span>
        <h1 className="text-3xl font-extrabold text-main mt-1">Hệ thống Thiết kế & Bộ Tokens Chuẩn hóa</h1>
        <p className="mt-2 text-sm text-muted">
          Bộ quy chuẩn giao diện cho Smart Career & Internship Platform — Tối ưu hóa tính chuyên nghiệp, tương phản cao, chuẩn công nghệ Enterprise SaaS (Linear / Stripe style).
        </p>
      </div>

      {/* 1. Color Tokens */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-main">1. Bảng màu & Tokens Giao diện</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
          <div className="rounded-card border border-border p-3 bg-surface shadow-subtle">
            <div className="h-10 rounded-control bg-[#F8FAFC] border border-border mb-2" />
            <p className="text-xs font-semibold text-main">Nền canvas</p>
            <p className="text-[11px] text-muted font-mono">#F8FAFC (Slate 50)</p>
          </div>
          <div className="rounded-card border border-border p-3 bg-surface shadow-subtle">
            <div className="h-10 rounded-control bg-white border border-border mb-2" />
            <p className="text-xs font-semibold text-main">Bề mặt Card</p>
            <p className="text-[11px] text-muted font-mono">#FFFFFF</p>
          </div>
          <div className="rounded-card border border-border p-3 bg-surface shadow-subtle">
            <div className="h-10 rounded-control bg-[#0F172A] mb-2" />
            <p className="text-xs font-semibold text-main">Chữ chính (Ink)</p>
            <p className="text-[11px] text-muted font-mono">#0F172A (Slate 900)</p>
          </div>
          <div className="rounded-card border border-border p-3 bg-surface shadow-subtle">
            <div className="h-10 rounded-control bg-[#475569] mb-2" />
            <p className="text-xs font-semibold text-main">Chữ phụ</p>
            <p className="text-[11px] text-muted font-mono">#475569 (Slate 600)</p>
          </div>
          <div className="rounded-card border border-border p-3 bg-surface shadow-subtle">
            <div className="h-10 rounded-control bg-[#2563EB] mb-2" />
            <p className="text-xs font-semibold text-main">Màu nhấn Brand</p>
            <p className="text-[11px] text-muted font-mono">#2563EB (Royal Blue)</p>
          </div>
          <div className="rounded-card border border-border p-3 bg-surface shadow-subtle">
            <div className="h-10 rounded-control bg-[#E2E8F0] mb-2" />
            <p className="text-xs font-semibold text-main">Đường viền</p>
            <p className="text-[11px] text-muted font-mono">#E2E8F0 (Slate 200)</p>
          </div>
        </div>

        {/* Match Score colors */}
        <div className="mt-4 bg-surface p-4 rounded-card border border-border">
          <h3 className="text-sm font-bold text-main mb-2">Thang điểm Match OKF (Nền nhạt + Chữ đậm, chuẩn WCAG AA)</h3>
          <div className="flex flex-wrap gap-3">
            <MatchBadge score={88} />
            <MatchBadge score={65} />
            <MatchBadge score={38} />
          </div>
        </div>
      </section>

      {/* 2. Typography */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-main">2. Typography</h2>
        <Card className="space-y-4">
          <div>
            <span className="text-xs text-muted block mb-1">Tiêu đề lớn H1 (Be Vietnam Pro 700 / 800 - tracking tight)</span>
            <p className="text-3xl font-extrabold text-main tracking-tight">
              Báo cáo Đánh giá Năng lực & Mức độ Khớp Việc làm
            </p>
          </div>
          <div className="border-t border-border pt-3">
            <span className="text-xs text-muted block mb-1">Tiêu đề H2 (Be Vietnam Pro 600 - 22px)</span>
            <p className="text-xl font-bold text-main">Danh sách vị trí thực tập phù hợp</p>
          </div>
          <div className="border-t border-border pt-3">
            <span className="text-xs text-muted block mb-1">Body Text (Be Vietnam Pro 400 - 14px/16px - line-height 1.6)</span>
            <p className="text-sm text-muted leading-relaxed max-w-2xl">
              Hệ thống sử dụng mô hình đối sánh tri thức nghề nghiệp (OKF) kết hợp dữ liệu tuyển dụng thực tế để trích xuất kỹ năng, đối chiếu lỗ hổng năng lực và đưa ra lộ trình trau dồi chính xác.
            </p>
          </div>
        </Card>
      </section>

      {/* 3. Buttons */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-main">3. Nút bấm (Button)</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" leftIcon={<Plus className="h-4 w-4" strokeWidth={1.5} />}>
            Nút chính (CTA)
          </Button>
          <Button variant="secondary" leftIcon={<Download className="h-4 w-4" strokeWidth={1.5} />}>
            Nút phụ
          </Button>
          <Button variant="outline">Nút viền mảnh</Button>
          <Button variant="ghost">Nút dạng link</Button>
          <Button variant="danger" leftIcon={<Trash2 className="h-4 w-4" strokeWidth={1.5} />}>
            Xoá bỏ
          </Button>
          <Button loading>Đang tải</Button>
          <Button disabled>Bị vô hiệu hoá</Button>
        </div>
        <div className="flex items-center gap-3 mt-2">
          <Button size="sm">Cỡ nhỏ (sm - 32px)</Button>
          <Button size="md">Cỡ chuẩn (md - 38px)</Button>
          <Button size="lg" rightIcon={<ArrowRight className="h-4 w-4" strokeWidth={1.5} />}>
            Cỡ lớn (lg - 44px)
          </Button>
        </div>
      </section>

      {/* 4. Form Controls */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-main">4. Biểu mẫu & Nhập liệu (Form Controls)</h2>
        <Card className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Họ và tên" id="demo-name" hint="Tối đa 150 ký tự" required>
            <Input id="demo-name" defaultValue="Nguyễn Văn A" />
          </Field>
          <Field label="Email liên hệ" id="demo-email" error="Địa chỉ email không hợp lệ">
            <Input id="demo-email" defaultValue="nguyenvana@" />
          </Field>
          <Field label="Vị trí quan tâm" id="demo-role">
            <Select id="demo-role" defaultValue="fe">
              <option value="fe">Frontend Developer</option>
              <option value="be">Backend Developer</option>
              <option value="full">Fullstack Developer</option>
            </Select>
          </Field>
          <div className="flex items-center pt-6">
            <Checkbox id="demo-check" label="Tôi đồng ý cho phép phân tích CV theo quy định bảo mật" defaultChecked />
          </div>
          <div className="md:col-span-2">
            <Field label="Tóm tắt kinh nghiệm" id="demo-bio">
              <Textarea id="demo-bio" placeholder="Mô tả các dự án thực tế hoặc học phần liên quan..." rows={3} />
            </Field>
          </div>
        </Card>
      </section>

      {/* 5. Tabs, Badges & Status */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-main">5. Tabs & Badges</h2>
        <Tabs
          label="Ví dụ Tabs"
          items={[
            { key: 'components', label: 'Tất cả thành phần', badge: 12 },
            { key: 'jobs', label: 'Việc làm phù hợp', badge: 5 },
            { key: 'analysis', label: 'Báo cáo kỹ năng' },
          ]}
          value={activeTab}
          onChange={setActiveTab}
        />
        <div className="flex flex-wrap gap-2 pt-2">
          <Badge tone="neutral">Mặc định</Badge>
          <Badge tone="primary">Màu nhấn</Badge>
          <Badge tone="info">Thông tin</Badge>
          <Badge tone="success">Thành công</Badge>
          <Badge tone="warning">Cảnh báo</Badge>
          <Badge tone="danger">Lỗi / Từ chối</Badge>
        </div>
        <div className="flex flex-wrap gap-2 pt-2">
          <StatusBadge kind="application" status="ACCEPTED" />
          <StatusBadge kind="application" status="UNDER_REVIEW" />
          <StatusBadge kind="job" status="PUBLISHED" />
          <StatusBadge kind="cv" status="PARSED" />
        </div>
      </section>

      {/* 6. DataTable */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-main">6. Bảng dữ liệu (DataTable kiểu Stripe/Linear)</h2>
        <DataTable
          caption="Danh sách việc làm mẫu"
          columns={[
            {
              key: 'role',
              header: 'Vị trí',
              cell: (r) => <span className="font-bold text-main">{r.role}</span>,
            },
            {
              key: 'company',
              header: 'Doanh nghiệp',
              cell: (r) => <span className="text-muted">{r.company}</span>,
            },
            {
              key: 'match',
              header: 'Độ khớp OKF',
              cell: (r) => <MatchBadge score={r.match} />,
            },
            {
              key: 'status',
              header: 'Trạng thái',
              cell: (r) => <StatusBadge kind="job" status={r.status as 'PUBLISHED' | 'CLOSED'} />,
            },
          ]}
          rows={sampleRows}
          rowKey={(r) => r.id}
        />
      </section>

      {/* 7. Modal & Toast */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-main">7. Hộp thoại & Thông báo (Modal & Toast)</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={() => setDialogOpen(true)}>
            Mở hộp thoại mẫu (Dialog)
          </Button>
          <Button variant="danger" onClick={() => setConfirmOpen(true)}>
            Mở xác nhận nguy hiểm (Confirm)
          </Button>
          <Button
            variant="outline"
            onClick={() => toast('Đã cập nhật dữ liệu thành công!', 'success')}
          >
            Bật Toast thành công
          </Button>
          <Button
            variant="outline"
            onClick={() => toast('Có lỗi xảy ra khi kết nối máy chủ.', 'danger')}
          >
            Bật Toast lỗi
          </Button>
        </div>

        <Dialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          title="Thông tin chi tiết hồ sơ"
          description="Xem xét kết quả thẩm định và các khuyến nghị từ hệ thống."
          footer={
            <Button variant="primary" size="sm" onClick={() => setDialogOpen(false)}>
              Hoàn tất
            </Button>
          }
        >
          <p className="text-sm text-slate-700 leading-relaxed">
            Nội dung trong hộp thoại được thiết kế với độ tương phản cao, phông chữ chuẩn hóa và cấu trúc gọn gàng theo chuẩn giao diện hiện đại.
          </p>
        </Dialog>

        <ConfirmDialog
          open={confirmOpen}
          title="Xác nhận xoá hồ sơ CV?"
          message="Hành động này không thể hoàn tác. Toàn bộ lịch sử đối soát kỹ năng và dữ liệu liên quan sẽ bị xoá vĩnh viễn."
          confirmLabel="Xoá vĩnh viễn"
          danger
          onCancel={() => setConfirmOpen(false)}
          onConfirm={() => {
            setConfirmOpen(false);
            toast('Đã xoá hồ sơ CV thành công.', 'neutral');
          }}
        />
      </section>

      {/* 8. Feedback States */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-main">8. Trạng thái phản hồi (Feedback States)</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <EmptyState
            title="Chưa có tin tuyển dụng nào"
            description="Hãy thử thay đổi tiêu chí lọc hoặc quay lại sau."
            action={<Button size="sm">Làm mới danh sách</Button>}
          />
          <ErrorState
            message="Không thể kết nối với dịch vụ đối soát OKF. Vui lòng kiểm tra kết nối mạng."
            onRetry={() => toast('Đang thử kết nối lại…', 'info')}
          />
        </div>
      </section>
    </div>
  );
}
