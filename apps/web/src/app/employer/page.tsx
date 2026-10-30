'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  Plus,
  Users,
  Briefcase,
  Eye,
  CheckCircle2,
  XCircle,
  Clock,
  Sparkles,
  Calendar,
  Send,
  FileText,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataTable } from '@/components/ui/data-table';
import { PageHeader } from '@/components/layout/page-header';
import { StatusBadge } from '@/components/feedback/status-badge';
import { MatchBadge } from '@/components/ui/match-badge';
import { Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/feedback/toast';

interface Applicant {
  id: string;
  name: string;
  position: string;
  appliedAt: string;
  matchScore: number;
  status: 'SUBMITTED' | 'UNDER_REVIEW' | 'INTERVIEW' | 'ACCEPTED' | 'REJECTED';
  skills: string[];
  missingSkills: string[];
}

export default function EmployerDashboardPage() {
  const toast = useToast();
  const [selectedApplicants, setSelectedApplicants] = useState<string[]>([]);
  const [previewApplicant, setPreviewApplicant] = useState<Applicant | null>(null);
  const [postJobOpen, setPostJobOpen] = useState(false);
  const [jobTitle, setJobTitle] = useState('');

  const [applicants, setApplicants] = useState<Applicant[]>([
    {
      id: 'app-1',
      name: 'Nguyễn Văn A',
      position: 'Frontend React Intern',
      appliedAt: '24/10/2026',
      matchScore: 92,
      status: 'UNDER_REVIEW',
      skills: ['React.js', 'Next.js', 'TypeScript', 'Tailwind CSS'],
      missingSkills: ['Unit Testing'],
    },
    {
      id: 'app-2',
      name: 'Trần Thị B',
      position: 'Frontend React Intern',
      appliedAt: '23/10/2026',
      matchScore: 84,
      status: 'INTERVIEW',
      skills: ['React.js', 'JavaScript ES6', 'HTML5/CSS3'],
      missingSkills: ['TypeScript nâng cao'],
    },
    {
      id: 'app-3',
      name: 'Lê Văn C',
      position: 'Backend Node.js Intern',
      appliedAt: '22/10/2026',
      matchScore: 71,
      status: 'SUBMITTED',
      skills: ['Node.js', 'Express', 'MongoDB'],
      missingSkills: ['Docker', 'PostgreSQL'],
    },
    {
      id: 'app-4',
      name: 'Phạm Minh D',
      position: 'Data Analyst Fresher',
      appliedAt: '20/10/2026',
      matchScore: 48,
      status: 'REJECTED',
      skills: ['Excel cơ bản'],
      missingSkills: ['Python', 'SQL', 'PowerBI'],
    },
  ]);

  function toggleApplicant(id: string) {
    setSelectedApplicants((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function toggleAll() {
    if (selectedApplicants.length === applicants.length) {
      setSelectedApplicants([]);
    } else {
      setSelectedApplicants(applicants.map((a) => a.id));
    }
  }

  function updateStatus(id: string, newStatus: Applicant['status']) {
    setApplicants((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: newStatus } : a)),
    );
    if (previewApplicant?.id === id) {
      setPreviewApplicant((prev) => (prev ? { ...prev, status: newStatus } : null));
    }
    const statusMsg =
      newStatus === 'INTERVIEW'
        ? 'Đã chuyển trạng thái: Mời phỏng vấn'
        : newStatus === 'ACCEPTED'
        ? 'Đã duyệt: Nhận thực tập'
        : 'Đã từ chối ứng viên';
    toast(statusMsg, newStatus === 'REJECTED' ? 'danger' : 'success');
  }

  function handleCreateJob() {
    if (!jobTitle.trim()) return;
    toast(`Đã tạo và gửi tin tuyển dụng "${jobTitle}" tới ban quản trị kiểm duyệt`, 'success');
    setJobTitle('');
    setPostJobOpen(false);
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Quản trị Tuyển dụng Doanh nghiệp"
        description="Theo dõi tin đăng tuyển dụng, thẩm định ứng viên dựa trên độ khớp kỹ năng OKF."
        actions={
          <Button
            variant="primary"
            leftIcon={<Plus className="h-4 w-4" strokeWidth={1.5} />}
            onClick={() => setPostJobOpen(true)}
          >
            Đăng tin tuyển dụng mới
          </Button>
        }
      />

      {/* Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="rounded-card border border-border bg-surface p-4.5 shadow-subtle">
          <span className="text-xs font-semibold text-muted block">Tin đang mở tuyển</span>
          <span className="text-2xl sm:text-3xl font-extrabold font-mono text-main block mt-1">4</span>
        </div>
        <div className="rounded-card border border-border bg-surface p-4.5 shadow-subtle">
          <span className="text-xs font-semibold text-muted block">Hồ sơ ứng tuyển mới</span>
          <span className="text-2xl sm:text-3xl font-extrabold font-mono text-primary block mt-1">18</span>
        </div>
        <div className="rounded-card border border-border bg-surface p-4.5 shadow-subtle">
          <span className="text-xs font-semibold text-muted block">Ứng viên khớp cao (&gt;80%)</span>
          <span className="text-2xl sm:text-3xl font-extrabold font-mono text-emerald-600 block mt-1">7</span>
        </div>
        <div className="rounded-card border border-border bg-surface p-4.5 shadow-subtle">
          <span className="text-xs font-semibold text-muted block">Lịch phỏng vấn tuần này</span>
          <span className="text-2xl sm:text-3xl font-extrabold font-mono text-main block mt-1">3</span>
        </div>
      </div>

      {/* Applicants Table with Bulk Actions */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-main">Danh sách ứng viên nộp hồ sơ gần đây</h2>
            <p className="text-xs text-muted">Được tự động xếp hạng theo độ khớp kỹ năng chuẩn hóa OKF</p>
          </div>

          {selectedApplicants.length > 0 && (
            <div className="flex items-center gap-2 text-xs bg-blue-50 px-3 py-1.5 rounded-control text-primary font-medium border border-blue-200">
              <span className="font-bold">Đã chọn {selectedApplicants.length} ứng viên:</span>
              <button
                onClick={() => {
                  selectedApplicants.forEach((id) => updateStatus(id, 'INTERVIEW'));
                  setSelectedApplicants([]);
                }}
                className="underline hover:text-blue-800 cursor-pointer font-semibold"
              >
                Gửi thư mời phỏng vấn hàng loạt
              </button>
              <span>·</span>
              <button
                onClick={() => {
                  selectedApplicants.forEach((id) => updateStatus(id, 'REJECTED'));
                  setSelectedApplicants([]);
                }}
                className="underline hover:text-red-700 cursor-pointer text-red-600 font-semibold"
              >
                Từ chối hàng loạt
              </button>
            </div>
          )}
        </div>

        <DataTable
          caption="Danh sách ứng viên"
          stickyHeader
          columns={[
            {
              key: 'select',
              header: (
                <input
                  type="checkbox"
                  checked={selectedApplicants.length === applicants.length}
                  onChange={toggleAll}
                  className="h-3.5 w-3.5 rounded border-border text-primary accent-primary cursor-pointer"
                />
              ),
              cell: (r) => (
                <input
                  type="checkbox"
                  checked={selectedApplicants.includes(r.id)}
                  onChange={() => toggleApplicant(r.id)}
                  className="h-3.5 w-3.5 rounded border-border text-primary accent-primary cursor-pointer"
                />
              ),
              className: 'w-10',
            },
            {
              key: 'name',
              header: 'Ứng viên',
              cell: (r) => (
                <div className="space-y-0.5">
                  <span className="font-bold text-main block">{r.name}</span>
                  <span className="text-[11px] text-muted">Mã hồ sơ: #{r.id}</span>
                </div>
              ),
            },
            {
              key: 'position',
              header: 'Vị trí nộp',
              cell: (r) => <span className="text-slate-700 font-medium">{r.position}</span>,
            },
            {
              key: 'matchScore',
              header: 'Độ khớp OKF',
              cell: (r) => <MatchBadge score={r.matchScore} />,
            },
            {
              key: 'appliedAt',
              header: 'Ngày nộp',
              cell: (r) => <span className="text-muted text-xs font-mono">{r.appliedAt}</span>,
            },
            {
              key: 'status',
              header: 'Trạng thái',
              cell: (r) => <StatusBadge kind="application" status={r.status} />,
            },
            {
              key: 'action',
              header: '',
              align: 'right',
              cell: (r) => (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setPreviewApplicant(r)}
                  leftIcon={<Eye className="h-3.5 w-3.5" strokeWidth={1.5} />}
                >
                  Xem hồ sơ
                </Button>
              ),
            },
          ]}
          rows={applicants}
          rowKey={(r) => r.id}
        />
      </div>

      {/* Candidate CV Detail Modal */}
      {previewApplicant && (
        <Dialog
          open={Boolean(previewApplicant)}
          onClose={() => setPreviewApplicant(null)}
          title={`Hồ sơ ứng viên: ${previewApplicant.name}`}
          description={`Ứng tuyển vị trí: ${previewApplicant.position} · Nộp ngày ${previewApplicant.appliedAt}`}
          maxWidth="lg"
          footer={
            <div className="flex w-full items-center justify-between">
              <Button variant="secondary" size="sm" onClick={() => setPreviewApplicant(null)}>
                Đóng
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => updateStatus(previewApplicant.id, 'REJECTED')}
                >
                  Từ chối
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => updateStatus(previewApplicant.id, 'INTERVIEW')}
                >
                  Mời phỏng vấn
                </Button>
              </div>
            </div>
          }
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-card border border-blue-200 bg-blue-50/60 p-4">
              <div>
                <span className="text-xs text-muted block font-medium">Độ khớp tiêu chuẩn OKF</span>
                <span className="text-3xl font-extrabold font-mono text-primary">{previewApplicant.matchScore}%</span>
              </div>
              <MatchBadge score={previewApplicant.matchScore} />
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-main">Kỹ năng ứng viên sở hữu:</h4>
              <div className="flex flex-wrap gap-1.5">
                {previewApplicant.skills.map((s) => (
                  <span key={s} className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold">
                    ✓ {s}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-main">Khoảng cách kỹ năng cần bổ sung:</h4>
              <div className="flex flex-wrap gap-1.5">
                {previewApplicant.missingSkills.map((s) => (
                  <span key={s} className="rounded-full bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold">
                    ! {s}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-control border border-border bg-slate-50 p-3 text-xs text-slate-700 leading-relaxed">
              <strong className="block text-main mb-1">Ghi chú từ thuật toán đối soát OKF:</strong>
              Ứng viên có kiến thức nền tảng tốt, đã có 2 dự án cá nhân thực tế. Khuyến nghị mời phỏng vấn kỹ thuật trực tuyến vòng 1.
            </div>
          </div>
        </Dialog>
      )}

      {/* Post Job Modal */}
      {postJobOpen && (
        <Dialog
          open={postJobOpen}
          onClose={() => setPostJobOpen(false)}
          title="Đăng tin tuyển dụng thực tập / Fresher mới"
          description="Tin đăng sẽ được kiểm duyệt và gắn thẻ kỹ năng tự động theo chuẩn OKF."
          maxWidth="md"
          footer={
            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setPostJobOpen(false)}>
                Huỷ
              </Button>
              <Button variant="primary" size="sm" onClick={handleCreateJob}>
                Tạo tin đăng
              </Button>
            </div>
          }
        >
          <div className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-main block mb-1">Tiêu đề vị trí tuyển dụng</label>
              <input
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="VD: Thực tập sinh Frontend React.js"
                className="w-full rounded-control border border-border p-2 text-xs text-main focus:border-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-main block mb-1">Mức phụ cấp dự kiến</label>
              <input
                type="text"
                defaultValue="5.000.000 - 8.000.000 VNĐ"
                className="w-full rounded-control border border-border p-2 text-xs text-main focus:border-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-main block mb-1">Kỹ năng yêu cầu chính</label>
              <input
                type="text"
                defaultValue="React, TypeScript, CSS, Git"
                className="w-full rounded-control border border-border p-2 text-xs text-main focus:border-primary focus:outline-none"
              />
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
