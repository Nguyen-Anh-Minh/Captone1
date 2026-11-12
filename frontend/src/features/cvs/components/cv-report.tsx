'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  FileCheck2,
  HelpCircle,
  Lightbulb,
  Printer,
  RefreshCw,
  TrendingUp,
  BookmarkPlus,
  Share2,
  ShieldCheck,
  Sparkles,
  Download,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { MatchBadge } from '@/components/ui/match-badge';
import { useToast } from '@/components/feedback/toast';
import type { CvAnalysisReport } from '../types';

interface CvReportProps {
  report: CvAnalysisReport;
  onReupload?: () => void;
}

export function CvReport({ report, onReupload }: CvReportProps) {
  const toast = useToast();
  const [skillFilter, setSkillFilter] = useState<'all' | 'possessed' | 'missing'>('all');
  const [savedRoadmaps, setSavedRoadmaps] = useState<string[]>([]);

  function handleSaveRoadmap(skillName: string) {
    if (savedRoadmaps.includes(skillName)) {
      toast(`Đã bỏ ${skillName} khỏi lộ trình học tập`, 'neutral');
      setSavedRoadmaps((prev) => prev.filter((s) => s !== skillName));
    } else {
      toast(`Đã thêm "${skillName}" vào lộ trình rèn luyện cá nhân`, 'success');
      setSavedRoadmaps((prev) => [...prev, skillName]);
    }
  }

  function handlePrint() {
    window.print();
  }

  return (
    <div className="space-y-8">
      {/* Editorial Report Header */}
      <div className="border-b border-border pb-6 bg-surface p-6 rounded-card shadow-subtle">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-sc-info-bg px-3 py-1 text-xs font-bold text-primary border border-sc-input-line/30">
              Báo cáo Thẩm định Năng lực OKF
            </span>
            <span className="text-xs text-muted font-mono">Mã hồ sơ: #CV-{report.analyzedAt.replace(/\//g, '')}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted">Thời điểm phân tích: {report.analyzedAt}</span>
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-control border border-border bg-white px-2.5 py-1 text-xs font-semibold text-sc-ink hover:bg-sc-page transition-colors shadow-xs cursor-pointer"
              title="Xuất file hoặc in báo cáo"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>In / Xuất PDF</span>
            </button>
          </div>
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold text-main tracking-tight leading-snug">
          Báo cáo Đối sánh Năng lực & Mức độ Khớp Nghề nghiệp
        </h1>
        <p className="mt-2 text-sm text-muted">
          Ứng viên: <strong className="text-main font-semibold">{report.candidateName}</strong> · Định hướng mục tiêu:{' '}
          <strong className="text-primary font-semibold">{report.targetRole}</strong>
        </p>
      </div>

      {/* Main Grid: Left content, Right sticky action rail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column (8 cols) */}
        <div className="lg:col-span-8 space-y-8">
          {/* Section 1: Executive Summary & Overall Score */}
          <section className="rounded-2xl border border-sc-input-line/25 bg-white shadow-[0_1px_3px_rgba(21,49,120,0.05)] p-6 sm:p-7 space-y-6 shadow-subtle">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary mb-1">
                <Sparkles className="h-4 w-4" />
                <span>1. Đánh giá tổng quan theo mô hình OKF</span>
              </div>
              <p className="mt-2 text-sm sm:text-base text-sc-ink leading-relaxed">
                {report.summary}
              </p>
            </div>

            {/* Score block: Big number + horizontal progress bar */}
            <div className="rounded-card border border-border bg-sc-page/70 p-5 space-y-3">
              <div className="flex items-end justify-between">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted block mb-1">
                    Điểm tương thích thị trường (OKF Score)
                  </span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl sm:text-5xl font-extrabold font-mono text-primary tracking-tight">
                      {report.overallScore}
                    </span>
                    <span className="text-lg font-mono text-muted">/ 100</span>
                  </div>
                </div>
                <MatchBadge score={report.overallScore} />
              </div>

              {/* Horizontal Bar */}
              <div className="w-full bg-slate-200 h-3 rounded-full overflow-hidden mt-2">
                <div
                  className="bg-primary h-full rounded-full transition-all duration-500"
                  style={{ width: `${report.overallScore}%` }}
                />
              </div>

              <div className="flex justify-between text-[11px] text-muted font-medium pt-1">
                <span>0 (Chưa khớp)</span>
                <span>50 (Đạt ngưỡng sàn)</span>
                <span>75 (Cạnh tranh tốt)</span>
                <span>100 (Khớp hoàn hảo)</span>
              </div>
            </div>
          </section>

          {/* Section 2: Skills Breakdown (Horizontal bars ranked by market demand) */}
          <section className="rounded-2xl border border-sc-input-line/25 bg-white shadow-[0_1px_3px_rgba(21,49,120,0.05)] p-6 sm:p-7 space-y-6 shadow-subtle">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-primary block">
                  2. Phân tích Kỹ năng theo Nhu cầu Tuyển dụng thực tế
                </span>
                <h2 className="text-lg font-bold text-main mt-0.5">
                  Kỹ năng đã đáp ứng & Khoảng cách cần bổ sung
                </h2>
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-1 rounded-control bg-sc-line p-1 text-xs self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setSkillFilter('all')}
                  className={`rounded-control px-2.5 py-1 font-semibold transition-colors cursor-pointer ${
                    skillFilter === 'all'
                      ? 'bg-white text-main shadow-xs'
                      : 'text-muted hover:text-main'
                  }`}
                >
                  Tất cả ({report.skillsPossessed.length + report.skillsMissing.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSkillFilter('possessed')}
                  className={`rounded-control px-2.5 py-1 font-semibold transition-colors cursor-pointer ${
                    skillFilter === 'possessed'
                      ? 'bg-white text-emerald-700 shadow-xs'
                      : 'text-muted hover:text-main'
                  }`}
                >
                  Đã có ({report.skillsPossessed.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSkillFilter('missing')}
                  className={`rounded-control px-2.5 py-1 font-semibold transition-colors cursor-pointer ${
                    skillFilter === 'missing'
                      ? 'bg-white text-amber-700 shadow-xs'
                      : 'text-muted hover:text-main'
                  }`}
                >
                  Còn thiếu ({report.skillsMissing.length})
                </button>
              </div>
            </div>

            {/* Kỹ năng đã có */}
            {(skillFilter === 'all' || skillFilter === 'possessed') && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-emerald-800 text-xs font-bold uppercase tracking-wider">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" strokeWidth={2} />
                  <span>Kỹ năng đã nhận diện từ CV ({report.skillsPossessed.length})</span>
                </div>

                <div className="space-y-2.5 pt-1">
                  {report.skillsPossessed.map((skill) => (
                    <div
                      key={skill.name}
                      className="rounded-card border border-border bg-sc-page p-4 space-y-2 hover:bg-sc-page transition-colors"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-main text-sm">{skill.name}</span>
                          {skill.userLevel && (
                            <span className="rounded-full bg-sc-info-bg border border-sc-input-line/30 px-2 py-0.5 text-[11px] text-primary font-semibold">
                              {skill.userLevel}
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-muted text-xs">
                          Tần suất thị trường: <strong className="text-sc-ink">{skill.marketDemand}%</strong>
                        </span>
                      </div>

                      {/* Thanh ngang thể hiện mức độ thị trường cần */}
                      <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                        <div
                          className="bg-primary h-full rounded-full"
                          style={{ width: `${skill.marketDemand}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Kỹ năng còn thiếu */}
            {(skillFilter === 'all' || skillFilter === 'missing') && (
              <div className="space-y-3 pt-2">
                <div className="flex items-center gap-2 text-amber-800 text-xs font-bold uppercase tracking-wider">
                  <TrendingUp className="h-4 w-4 text-amber-600" strokeWidth={2} />
                  <span>Kỹ năng thị trường tuyển dụng yêu cầu nhưng chưa có trong CV ({report.skillsMissing.length})</span>
                </div>

                <div className="space-y-2.5 pt-1">
                  {report.skillsMissing.map((skill) => {
                    const isSaved = savedRoadmaps.includes(skill.name);
                    return (
                      <div
                        key={skill.name}
                        className="rounded-card border border-amber-200/80 bg-amber-50/30 p-4 space-y-2.5 hover:bg-amber-50/50 transition-colors"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-main text-sm">{skill.name}</span>
                            <span className="rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-[11px] text-amber-800 font-semibold">
                              {skill.proficiencyRequired || 'Cần bổ sung'}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="font-mono text-muted text-xs">
                              Nhu cầu: <strong className="text-amber-900">{skill.marketDemand}%</strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => handleSaveRoadmap(skill.name)}
                              className={`inline-flex items-center gap-1 rounded-control px-2 py-1 text-[11px] font-semibold border transition-colors cursor-pointer ${
                                isSaved
                                  ? 'bg-blue-600 text-white border-blue-600'
                                  : 'bg-white text-primary border-sc-input-line/30 hover:bg-sc-info-bg'
                              }`}
                            >
                              <BookmarkPlus className="h-3 w-3" />
                              <span>{isSaved ? 'Đã thêm lộ trình' : '+ Thêm vào lộ trình'}</span>
                            </button>
                          </div>
                        </div>

                        <div className="w-full bg-amber-200/60 h-2 rounded-full overflow-hidden">
                          <div
                            className="bg-amber-600 h-full rounded-full"
                            style={{ width: `${skill.marketDemand}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Section 3: Recommendations */}
          <section className="rounded-2xl border border-sc-input-line/25 bg-white shadow-[0_1px_3px_rgba(21,49,120,0.05)] p-6 sm:p-7 space-y-6 shadow-subtle">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-primary block">
                3. Đề xuất cải thiện hồ sơ trọng tâm
              </span>
              <h2 className="text-lg font-bold text-main mt-0.5">
                Các bước hành động giúp tăng tỷ lệ trúng tuyển
              </h2>
              <p className="mt-1 text-xs text-muted leading-relaxed">
                Được sắp xếp theo mức độ ảnh hưởng trực tiếp đến quyết định qua vòng lọc hồ sơ của Tech Lead và HR.
              </p>
            </div>

            <ol className="space-y-4">
              {report.recommendations.map((rec, index) => (
                <li
                  key={rec.id}
                  className="rounded-card border border-border bg-sc-page/60 p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-white text-xs font-bold shrink-0 shadow-xs">
                      {index + 1}
                    </span>
                    <h3 className="font-bold text-main text-sm sm:text-base">{rec.title}</h3>
                  </div>

                  {/* Vì sao & Làm gì */}
                  <div className="pl-10 space-y-2 text-xs sm:text-sm leading-relaxed">
                    <div className="flex items-start gap-2 text-muted">
                      <strong className="text-sc-ink shrink-0 font-semibold">Vì sao quan trọng:</strong>
                      <span>{rec.why}</span>
                    </div>

                    <div className="flex items-start gap-2 text-primary font-medium bg-sc-info-bg/80 p-3 rounded-control border border-blue-100">
                      <strong className="text-primary shrink-0 font-bold">Hướng xử lý đề xuất:</strong>
                      <span>{rec.action}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Right Sticky Action Rail (4 cols) */}
        <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-20">
          {/* Box 1: Xem việc làm phù hợp */}
          <Card className="space-y-4 border-sc-input-line/30 bg-white shadow-card">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                Cơ hội nghề nghiệp
              </span>
              <h3 className="text-base font-bold text-main mt-1">
                {report.matchingJobsCount} vị trí phù hợp với bạn
              </h3>
              <p className="mt-1 text-xs text-muted leading-relaxed">
                Các vị trí thực tập / fresher có chỉ số tương thích &gt;75% theo thuật toán đối soát OKF.
              </p>
            </div>

            <Link href="/jobs" className="block w-full">
              <Button
                variant="primary"
                size="md"
                className="w-full"
                rightIcon={<ArrowRight className="h-4 w-4" strokeWidth={1.5} />}
              >
                Khám phá {report.matchingJobsCount} việc làm gợi ý
              </Button>
            </Link>
          </Card>

          {/* Box 2: Tải lại CV khác */}
          {onReupload && (
            <Card className="space-y-3 bg-surface">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                Cập nhật hoặc thẩm định lại
              </h3>
              <p className="text-xs text-muted leading-relaxed">
                Sau khi chỉnh sửa CV theo các khuyến nghị trên, bạn có thể tải lên lại để kiểm tra điểm tương thích mới.
              </p>
              <Button
                variant="secondary"
                size="sm"
                className="w-full"
                onClick={onReupload}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />}
              >
                Thẩm định tệp CV khác
              </Button>
            </Card>
          )}

          {/* Box 3: Chứng thực chuẩn hóa OKF */}
          <div className="rounded-card border border-border bg-sc-page p-4 text-xs text-muted space-y-2">
            <div className="flex items-center gap-2 text-sc-ink font-semibold">
              <ShieldCheck className="h-4 w-4 text-primary" />
              <span>Tiêu chuẩn Hướng nghiệp OKF</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              Dữ liệu được cập nhật từ mạng lưới hơn 100+ doanh nghiệp công nghệ đối tác tại TP.HCM, Hà Nội và Đà Nẵng.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
