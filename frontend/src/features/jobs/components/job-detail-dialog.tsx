'use client';

import { useState } from 'react';
import {
  Building2,
  MapPin,
  Banknote,
  Clock,
  CheckCircle2,
  AlertCircle,
  Send,
  FileCheck2,
  Bookmark,
  Share2,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { MatchBadge } from '@/components/ui/match-badge';
import { useToast } from '@/components/feedback/toast';
import type { JobSummary } from '../types';
import { formatSalary, JOB_TYPE_LABEL } from '../utils/format';

interface JobDetailDialogProps {
  job: JobSummary | null;
  matchScore: number;
  matchReason?: string;
  isSaved?: boolean;
  onSaveToggle?: (jobId: string) => void;
  open: boolean;
  onClose: () => void;
}

export function JobDetailDialog({
  job,
  matchScore,
  matchReason,
  isSaved = false,
  onSaveToggle,
  open,
  onClose,
}: JobDetailDialogProps) {
  const toast = useToast();
  const [applying, setApplying] = useState(false);
  const [applied, setApplied] = useState(false);
  const [coverNote, setCoverNote] = useState('');

  if (!job) return null;

  const score = matchScore;
  const initials = job.company.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

  function handleApply() {
    setApplying(true);
    setTimeout(() => {
      setApplying(false);
      setApplied(true);
      toast('Đã nộp hồ sơ ứng tuyển thành công! Nhà tuyển dụng sẽ xem xét và phản hồi qua email.', 'success');
    }, 1000);
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title=""
      maxWidth="xl"
      footer={
        <div className="flex w-full items-center justify-between">
          <div className="flex items-center gap-2">
            {onSaveToggle && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onSaveToggle(job.id)}
                leftIcon={<Bookmark className="h-4 w-4" fill={isSaved ? 'currentColor' : 'none'} />}
              >
                {isSaved ? 'Đã lưu tin' : 'Lưu tin'}
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Đóng
            </Button>
            {applied ? (
              <Button variant="primary" size="sm" disabled className="bg-emerald-600 hover:bg-emerald-600">
                <CheckCircle2 className="h-4 w-4 mr-1 text-white" />
                Đã nộp đơn ứng tuyển
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                loading={applying}
                onClick={handleApply}
                leftIcon={<Send className="h-3.5 w-3.5" />}
              >
                Ứng tuyển ngay
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Header Block */}
        <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-control border border-border bg-sc-page text-base font-bold text-sc-ink select-none shadow-xs">
              {initials || <Building2 className="h-6 w-6 text-sc-muted" strokeWidth={1.5} />}
            </div>
            <div>
              <h2 className="text-xl font-bold text-main">{job.title}</h2>
              <div className="flex items-center gap-2 text-sm text-muted mt-0.5">
                <span className="font-semibold text-sc-ink">{job.company.name}</span>
                <span>•</span>
                <span>{job.location}</span>
                {job.isRemote && <span className="text-primary font-medium">(Làm việc từ xa)</span>}
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-2">
                <span className="rounded-full bg-sc-line px-2.5 py-0.5 text-xs font-semibold text-sc-ink border border-sc-input-line/25">
                  {JOB_TYPE_LABEL[job.jobType] || job.jobType}
                </span>
                <span className="rounded-full bg-sc-info-bg px-2.5 py-0.5 text-xs font-semibold text-sc-primary border border-sc-input-line/30">
                  {job.field}
                </span>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                  {formatSalary(job)}
                </span>
              </div>
            </div>
          </div>
          <MatchBadge score={score} />
        </div>

        {/* OKF Match Intelligence Box */}
        <div className="rounded-card border border-sc-input-line/30 bg-sc-info-bg/50 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-blue-800 uppercase tracking-wider">
              <Sparkles className="h-4 w-4 text-primary" />
              <span>Phân tích Tương thích theo Chuẩn OKF</span>
            </div>
            <span className="text-xs font-semibold text-primary">{score}% Tương thích</span>
          </div>

          <div className="w-full bg-blue-200/60 h-2 rounded-full overflow-hidden">
            <div className="bg-primary h-full rounded-full transition-all duration-500" style={{ width: `${score}%` }} />
          </div>

          <p className="text-xs text-sc-ink leading-relaxed">
            {matchReason || `Hồ sơ của bạn khớp cao với vị trí này về kiến thức nền tảng ${job.field}, kỹ năng công nghệ và địa điểm làm việc.`}
          </p>

          <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
            <div className="rounded-control bg-white p-2 border border-blue-100 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span className="text-sc-ink truncate">Kỹ năng khớp: React, TypeScript, CSS</span>
            </div>
            <div className="rounded-control bg-white p-2 border border-blue-100 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
              <span className="text-sc-ink truncate">Điểm cộng thêm: Viết Unit Test</span>
            </div>
          </div>
        </div>

        {/* Job Details Content */}
        <div className="space-y-4 text-sm text-sc-ink">
          <div>
            <h3 className="font-bold text-main mb-1.5 text-sm uppercase tracking-wide">Mô tả công việc & Trách nhiệm</h3>
            <ul className="list-disc list-inside space-y-1 text-muted text-xs sm:text-sm pl-1 leading-relaxed">
              <li>Tham gia phát triển các tính năng giao diện người dùng theo thiết kế từ Figma/design system.</li>
              <li>Phối hợp cùng đội ngũ kỹ thuật Backend để tích hợp và kiểm thử RESTful APIs.</li>
              <li>Tối ưu hóa hiệu năng trải nghiệm ứng dụng, đảm bảo tính đáp ứng trên cả Desktop và Mobile.</li>
              <li>Được hướng dẫn trực tiếp bởi Mentor kỹ thuật theo mô hình 1:1 trong suốt kỳ thực tập.</li>
            </ul>
          </div>

          <div>
            <h3 className="font-bold text-main mb-1.5 text-sm uppercase tracking-wide">Yêu cầu ứng viên</h3>
            <ul className="list-disc list-inside space-y-1 text-muted text-xs sm:text-sm pl-1 leading-relaxed">
              <li>Sinh viên năm 3, năm cuối hoặc người mới tốt nghiệp chuyên ngành CNTT / Phần mềm.</li>
              <li>Nắm vững nền tảng JavaScript/TypeScript hiện đại, cấu trúc dữ liệu và giải thuật cơ bản.</li>
              <li>Đã từng làm dự án cá nhân hoặc đồ án học tập sử dụng React / Next.js hoặc liên quan.</li>
              <li>Tinh thần học hỏi cao, chủ động trong công việc và có tinh thần trách nhiệm.</li>
            </ul>
          </div>

          <div>
            <h3 className="font-bold text-main mb-1.5 text-sm uppercase tracking-wide">Quyền lợi & Đãi ngộ</h3>
            <ul className="list-disc list-inside space-y-1 text-muted text-xs sm:text-sm pl-1 leading-relaxed">
              <li>Mức trợ cấp thực tập cạnh tranh từ {formatSalary(job)}.</li>
              <li>Cơ hội xem xét chuyển tiếp lên vị trí Nhân viên chính thức (Fresher/Junior) sau kỳ thực tập.</li>
              <li>Hỗ trợ dấu mộc và số liệu phục vụ báo cáo thực tập tốt nghiệp.</li>
              <li>Tham gia các hoạt động ngoại khóa, teambuilding, trà chiều hàng tuần tại văn phòng.</li>
            </ul>
          </div>
        </div>

        {/* Quick Apply Form Section */}
        {!applied ? (
          <div className="rounded-card border border-border bg-sc-page p-4 space-y-3">
            <h4 className="text-xs font-bold text-main uppercase tracking-wider flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-primary" />
              <span>Hồ sơ dùng để ứng tuyển</span>
            </h4>
            <div className="flex items-center justify-between rounded-control border border-border bg-white p-3 text-xs">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded bg-sc-info-bg text-primary flex items-center justify-center font-bold">
                  PDF
                </div>
                <div>
                  <div className="font-semibold text-main">CV_Nguyen_Van_A_Frontend.pdf</div>
                  <div className="text-muted text-[11px]">Đã thẩm định OKF · Điểm tương thích: 84/100</div>
                </div>
              </div>
              <span className="text-primary font-semibold text-xs">Mặc định</span>
            </div>

            <div className="space-y-1">
              <label htmlFor="coverNote" className="text-xs font-medium text-main">
                Lời nhắn gửi nhà tuyển dụng (không bắt buộc):
              </label>
              <textarea
                id="coverNote"
                rows={2}
                value={coverNote}
                onChange={(e) => setCoverNote(e.target.value)}
                placeholder="Ví dụ: Em rất hào hứng với vị trí này và sẵn sàng bắt đầu thực tập từ tháng tới..."
                className="w-full rounded-control border border-border bg-white px-3 py-1.5 text-xs text-main placeholder:text-muted/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>
        ) : (
          <div className="rounded-card border border-emerald-200 bg-emerald-50 p-4 text-center space-y-1">
            <CheckCircle2 className="h-8 w-8 text-emerald-600 mx-auto" />
            <h4 className="font-bold text-emerald-900 text-sm">Nộp hồ sơ thành công!</h4>
            <p className="text-xs text-emerald-800">
              Hồ sơ của bạn đã được chuyển tới bộ phận tuyển dụng của {job.company.name}.
            </p>
          </div>
        )}
      </div>
    </Dialog>
  );
}

