'use client';

import { useState } from 'react';
import { PageHeader } from '@/components/layout/page-header';
import { CvUpload } from '@/features/cvs/components/cv-upload';
import { CvReport } from '@/features/cvs/components/cv-report';
import { SAMPLE_CV_REPORT } from '@/features/cvs/api/cvs-api';
import type { CvAnalysisReport } from '@/features/cvs/types';

export default function StudentCvPage() {
  const [report, setReport] = useState<CvAnalysisReport | null>(SAMPLE_CV_REPORT);
  const [showUploadModal, setShowUploadModal] = useState(false);

  function handleAnalysisDone(file: File) {
    setReport({
      ...SAMPLE_CV_REPORT,
      candidateName: file.name.replace(/\.[^/.]+$/, ''),
      analyzedAt: new Date().toLocaleDateString('vi-VN'),
    });
    setShowUploadModal(false);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Báo cáo Đánh giá CV & Khớp Việc làm"
        description="Thẩm định chi tiết mức độ tương thích của hồ sơ với yêu cầu tuyển dụng thực tế theo chuẩn OKF."
      />

      {showUploadModal || !report ? (
        <div className="max-w-2xl mx-auto py-4">
          <CvUpload onAnalysisComplete={handleAnalysisDone} />
          {report && (
            <div className="mt-4 text-center">
              <button
                onClick={() => setShowUploadModal(false)}
                className="text-xs text-muted hover:text-main underline"
              >
                Quay lại xem báo cáo hiện tại
              </button>
            </div>
          )}
        </div>
      ) : (
        <CvReport report={report} onReupload={() => setShowUploadModal(true)} />
      )}
    </div>
  );
}

