'use client';

import { useState, useRef, type DragEvent, type ChangeEvent } from 'react';
import { CheckCircle2, FileUp, FileText, AlertCircle, ArrowRight, Sparkles, Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/utils/cn';

interface CvUploadProps {
  onAnalysisComplete?: (file: File) => void;
  className?: string;
}

type StepStatus = 'idle' | 'reading' | 'extracting' | 'matching' | 'completed' | 'error';

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB
const ACCEPTED_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/jpeg',
  'image/png',
];

const SAMPLE_PRESETS = [
  {
    name: 'CV_Nguyen_Van_A_Frontend.pdf',
    role: 'Frontend / Fullstack Intern',
    size: 245 * 1024,
    score: 84,
  },
  {
    name: 'CV_Tran_Minh_B_Backend.pdf',
    role: 'Backend Node.js / Golang Fresher',
    size: 310 * 1024,
    score: 76,
  },
  {
    name: 'CV_Le_Hoang_C_Data_AI.pdf',
    role: 'Data Science & AI Intern',
    size: 280 * 1024,
    score: 91,
  },
];

export function CvUpload({ onAnalysisComplete, className }: CvUploadProps) {
  const [dragOver, setDragOver] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [processStep, setProcessStep] = useState<StepStatus>('idle');
  const inputRef = useRef<HTMLInputElement>(null);

  function validateFile(file: File): boolean {
    setErrorMessage(null);
    if (!ACCEPTED_TYPES.includes(file.type) && !/\.(pdf|docx|jpe?g|png)$/i.test(file.name)) {
      setErrorMessage('Định dạng tệp không được hỗ trợ. Vui lòng tải lên tệp PDF, DOCX hoặc ảnh JPG/PNG.');
      return false;
    }
    if (file.size > MAX_BYTES) {
      setErrorMessage('Dung lượng tệp vượt quá 10MB. Vui lòng nén hoặc chọn tệp nhỏ hơn.');
      return false;
    }
    return true;
  }

  function handleFile(file: File) {
    if (validateFile(file)) {
      setSelectedFile(file);
    }
  }

  function selectPreset(preset: typeof SAMPLE_PRESETS[0]) {
    const dummyBlob = new Blob(['sample cv content'], { type: 'application/pdf' });
    const dummyFile = new File([dummyBlob], preset.name, {
      type: 'application/pdf',
      lastModified: Date.now(),
    });
    setSelectedFile(dummyFile);
    startAnalysisWithFile(dummyFile);
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFile(e.dataTransfer.files[0]);
    }
  }

  function onChange(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files && e.target.files.length > 0) {
      handleFile(e.target.files[0]);
    }
  }

  function startAnalysis() {
    if (!selectedFile) return;
    startAnalysisWithFile(selectedFile);
  }

  function startAnalysisWithFile(file: File) {
    setProcessStep('reading');
    setTimeout(() => {
      setProcessStep('extracting');
      setTimeout(() => {
        setProcessStep('matching');
        setTimeout(() => {
          setProcessStep('completed');
          onAnalysisComplete?.(file);
        }, 1100);
      }, 1000);
    }, 900);
  }

  function formatFileSize(bytes: number): string {
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  const isProcessing =
    processStep === 'reading' || processStep === 'extracting' || processStep === 'matching';

  return (
    <Card className={cn('space-y-6 shadow-card', className)}>
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="rounded bg-sc-info-bg px-2 py-0.5 text-xs font-semibold text-primary border border-sc-input-line/30">
            Mô hình OKF Thẩm định
          </span>
          <span className="text-xs text-muted">Chuẩn hóa dữ liệu tuyển dụng 2026</span>
        </div>
        <h2 className="text-xl font-bold text-main">Tải lên hồ sơ CV để thẩm định năng lực</h2>
        <p className="mt-1 text-xs text-muted leading-relaxed">
          Hệ thống sẽ bóc tách các kỹ năng trong CV của bạn, đối soát với Khung tri thức nghề nghiệp (OKF) và cơ sở dữ liệu việc làm thực tế tại Việt Nam để chỉ ra khoảng cách năng lực.
        </p>
      </div>

      {/* Vùng kéo thả */}
      {!isProcessing && processStep !== 'completed' && (
        <>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
            className={cn(
              'flex flex-col items-center justify-center rounded-card border-2 border-dashed p-8 text-center transition-all cursor-pointer select-none',
              dragOver
                ? 'border-primary bg-primary-light/60 scale-[0.99]'
                : 'border-sc-input-line/50 bg-sc-page/60 hover:bg-sc-line/60 hover:border-primary/50',
            )}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.docx,.jpg,.jpeg,.png,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png"
              onChange={onChange}
              className="hidden"
            />
            <div className="flex h-13 w-13 items-center justify-center rounded-full bg-sc-info-bg border border-blue-100 text-primary mb-3 shadow-xs">
              <FileUp className="h-6 w-6 text-primary" strokeWidth={1.75} />
            </div>
            <p className="text-sm font-semibold text-main">
              Kéo và thả tệp CV của bạn vào đây, hoặc <span className="text-primary underline">chọn từ máy tính</span>
            </p>
            <p className="mt-1.5 text-xs text-muted">
              Định dạng hỗ trợ: <strong className="text-sc-ink">PDF, DOCX</strong> · Dung lượng tối đa: <strong className="text-sc-ink">10 MB</strong>
            </p>
          </div>

          {/* Quick Sample CV Chips */}
          <div className="rounded-card border border-border bg-sc-page/70 p-3.5 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-sc-ink">
              <Wand2 className="h-3.5 w-3.5 text-primary" />
              <span>Chưa có sẵn file CV? Nhấn chọn CV mẫu để thẩm định ngay:</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {SAMPLE_PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => selectPreset(p)}
                  className="rounded-control border border-border bg-white p-2.5 text-left hover:border-primary/50 hover:bg-sc-info-bg/40 transition-all cursor-pointer shadow-subtle group"
                >
                  <div className="font-semibold text-xs text-main group-hover:text-primary truncate">
                    {p.name.replace('.pdf', '')}
                  </div>
                  <div className="text-[11px] text-muted truncate">{p.role}</div>
                  <div className="flex items-center justify-between text-[10px] text-primary font-medium mt-1">
                    <span>Mẫu có sẵn</span>
                    <span className="font-bold font-mono">{p.score}% Match</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {errorMessage && (
            <div className="flex items-center gap-2 rounded-control border border-match-low-border bg-match-low-bg p-3 text-xs text-match-low">
              <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Hiển thị tệp đã chọn */}
          {selectedFile && (
            <div className="flex items-center justify-between rounded-control border border-border bg-white p-4 shadow-subtle">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-10 w-10 rounded-control bg-sc-info-bg text-primary flex items-center justify-center font-bold text-xs shrink-0">
                  CV
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-main truncate">{selectedFile.name}</p>
                  <p className="text-xs text-muted">{formatFileSize(selectedFile.size)}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedFile(null);
                  }}
                >
                  Đổi tệp
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={startAnalysis}
                  rightIcon={<ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />}
                >
                  Bắt đầu phân tích
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Trạng thái tiến trình phân tích bằng chữ theo yêu cầu */}
      {isProcessing && (
        <div className="rounded-card border border-border bg-white p-6 space-y-4 shadow-subtle">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-primary animate-ping" />
              <span className="text-xs font-bold uppercase tracking-wider text-primary">
                Tiến trình thẩm định hồ sơ theo OKF
              </span>
            </div>
            <span className="text-xs text-muted font-medium">
              {selectedFile?.name} ({selectedFile && formatFileSize(selectedFile.size)})
            </span>
          </div>

          <div className="space-y-3.5 pt-2">
            {/* Bước 1 */}
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  'flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-colors',
                  processStep === 'reading'
                    ? 'border-2 border-primary bg-primary text-white shadow-xs'
                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200',
                )}
              >
                {processStep !== 'reading' ? <CheckCircle2 className="h-4 w-4" strokeWidth={2} /> : '1'}
              </div>
              <div>
                <span
                  className={cn(
                    'text-sm block',
                    processStep === 'reading' ? 'font-semibold text-main' : 'text-sc-muted',
                  )}
                >
                  Đọc cấu trúc file & kiểm tra tính nguyên vẹn văn bản
                </span>
                {processStep === 'reading' && (
                  <span className="text-[11px] text-primary">Đang giải mã định dạng và văn bản thuần…</span>
                )}
              </div>
            </div>

            {/* Bước 2 */}
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  'flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-colors',
                  processStep === 'extracting'
                    ? 'border-2 border-primary bg-primary text-white shadow-xs'
                    : processStep === 'matching'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'border border-border bg-sc-line text-sc-chip-text',
                )}
              >
                {processStep === 'matching' ? (
                  <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
                ) : (
                  '2'
                )}
              </div>
              <div>
                <span
                  className={cn(
                    'text-sm block',
                    processStep === 'extracting' ? 'font-semibold text-main' : 'text-sc-muted',
                  )}
                >
                  Trích xuất danh mục kỹ năng và kinh nghiệm thực tế
                </span>
                {processStep === 'extracting' && (
                  <span className="text-[11px] text-primary">Đã đối soát 14 thực thể kỹ thuật theo taxonomy OKF…</span>
                )}
              </div>
            </div>

            {/* Bước 3 */}
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  'flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-colors',
                  processStep === 'matching'
                    ? 'border-2 border-primary bg-primary text-white shadow-xs'
                    : 'border border-border bg-sc-line text-sc-chip-text',
                )}
              >
                3
              </div>
              <div>
                <span
                  className={cn(
                    'text-sm block',
                    processStep === 'matching' ? 'font-semibold text-main' : 'text-sc-muted',
                  )}
                >
                  Đối chiếu tiêu chuẩn thị trường & tính toán độ tương thích OKF
                </span>
                {processStep === 'matching' && (
                  <span className="text-[11px] text-primary">Đang so khớp với 1.450+ tiêu chuẩn tin tuyển dụng…</span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Hoàn tất phân tích */}
      {processStep === 'completed' && (
        <div className="rounded-card border border-emerald-200 bg-emerald-50 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-subtle">
          <div className="flex items-center gap-2.5 text-emerald-800">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" strokeWidth={2} />
            <div>
              <span className="text-sm font-bold">Thẩm định hồ sơ hoàn tất!</span>
              <p className="text-xs text-emerald-700">Báo cáo đánh giá năng lực theo mô hình OKF đã sẵn sàng.</p>
            </div>
          </div>
          <Button
            size="sm"
            variant="primary"
            onClick={() => onAnalysisComplete?.(selectedFile!)}
            rightIcon={<ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />}
          >
            Xem kết quả đánh giá ngay
          </Button>
        </div>
      )}
    </Card>
  );
}
