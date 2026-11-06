'use client';

import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Download, FileText, Plus, UploadCloud } from 'lucide-react';
import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { ScBadge } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScInput } from '@/components/sc/field';
import { ConfirmDialog } from '@/components/ui/dialog';
import { ApiError } from '@/types/api';
import { useCreateCv, useCvDownloadUrl, useGiveConsent, useMyCvs, useUploadCvVersion } from '../api/cvs-api';
import type { Cv, ParseStatus } from '../types';

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_NAME = 120;
const ACCEPT = '.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const STATUS: Record<ParseStatus, { label: string; kind: 'success' | 'error' | 'match' | 'neutral' }> = {
  UPLOADED: { label: 'Đã tải lên — chờ phân tích', kind: 'neutral' },
  PARSING: { label: 'AI đang phân tích…', kind: 'match' },
  PARSED: { label: 'Đã phân tích', kind: 'success' },
  FAILED: { label: 'Phân tích lỗi — hãy tải lại', kind: 'error' },
};

/** Client check before upload; Core enforces the same policy (PDF/DOCX ≤ 5 MB). */
function fileProblem(file: File): string | null {
  if (!/\.(pdf|docx)$/i.test(file.name)) return 'Chỉ nhận tệp PDF hoặc DOCX.';
  if (file.size > MAX_BYTES) return 'Tệp vượt quá 5 MB.';
  return null;
}

/**
 * "CV đã tải lên" on the real Core flow (BUSINESS_RULES §2): create CV → upload a version (202) →
 * AI parses in the background (UPLOADED → PARSING → PARSED | FAILED, auto-refresh) → signed 5-minute download.
 * A 428 from Core means the AI-processing notice was not accepted yet: ask, record consent, retry.
 */
export function CvManager() {
  const toast = useToast();
  const cvs = useMyCvs();
  const createCv = useCreateCv();
  const upload = useUploadCvVersion();
  const consent = useGiveConsent();
  const download = useCvDownloadUrl();
  const fileInput = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [pendingUpload, setPendingUpload] = useState<{ cvId: string; file: File } | null>(null);
  const [name, setName] = useState('');

  function send(cvId: string, file: File) {
    upload.mutate(
      { cvId, file },
      {
        onSuccess: () => toast('Đã tải CV lên. AI đang phân tích, trạng thái sẽ tự cập nhật.', 'success'),
        onError: (e) => {
          if (e instanceof ApiError && e.status === 428) setPendingUpload({ cvId, file });
          else toast(e.message, 'danger');
        },
      },
    );
  }

  function pick(cvId: string) {
    setTarget(cvId);
    fileInput.current?.click();
  }

  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !target) return;
    const problem = fileProblem(file);
    if (problem) return toast(problem, 'danger');
    send(target, file);
  }

  function acceptConsent() {
    if (!pendingUpload) return;
    consent.mutate(undefined, {
      onSuccess: () => {
        const retry = pendingUpload;
        setPendingUpload(null);
        send(retry.cvId, retry.file);
      },
      onError: (e) => toast(e.message, 'danger'),
    });
  }

  function create(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return toast('Hãy đặt tên cho CV (ví dụ: CV Frontend).', 'danger');
    createCv.mutate(trimmed, {
      onSuccess: () => {
        setName('');
        toast('Đã tạo CV. Bấm "Tải phiên bản" để tải tệp lên.', 'success');
      },
      onError: (err) => toast(err.message, 'danger'),
    });
  }

  function open(cvId: string, versionId: string) {
    download.mutate(
      { cvId, versionId },
      {
        onSuccess: (url) => (url ? window.open(url, '_blank', 'noopener') : toast('Không lấy được link tải.', 'danger')),
        onError: (e) => toast(e.message, 'danger'),
      },
    );
  }

  return (
    <ScCard className="p-5 sm:p-6">
      <h2 className="text-base font-bold text-sc-ink">CV đã tải lên</h2>
      <p className="mt-1 text-xs text-sc-muted">PDF hoặc DOCX, tối đa 5 MB. Mỗi lần tải là một phiên bản mới, AI sẽ phân tích kỹ năng.</p>

      <form onSubmit={create} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <ScInput
          aria-label="Tên CV mới"
          placeholder="Tên CV mới, ví dụ: CV Frontend Intern"
          maxLength={MAX_NAME}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <ScButton type="submit" variant="outline" disabled={createCv.isPending} leftIcon={<Plus className="h-4 w-4" />}>
          Tạo CV
        </ScButton>
      </form>

      <input ref={fileInput} type="file" accept={ACCEPT} className="hidden" onChange={onFile} />

      <div className="mt-5">
        {cvs.isPending && <LoadingSkeleton rows={2} />}
        {cvs.isError && <ErrorState message={cvs.error.message} onRetry={() => cvs.refetch()} />}
        {cvs.isSuccess && cvs.data.length === 0 && (
          <p className="rounded-[8px] border border-dashed border-sc-line px-4 py-6 text-center text-xs text-sc-muted">
            Chưa có CV nào — tạo CV đầu tiên ở trên rồi tải tệp lên.
          </p>
        )}
        {cvs.isSuccess && cvs.data.length > 0 && (
          <ul className="space-y-3">
            {cvs.data.map((cv) => (
              <CvRow key={cv.id} cv={cv} uploading={upload.isPending && target === cv.id} onUpload={() => pick(cv.id)} onOpen={open} />
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={pendingUpload !== null}
        title="Đồng ý cho AI xử lý CV?"
        message="CV của bạn sẽ được hệ thống AI đọc để rút kỹ năng và tính độ phù hợp với việc làm. Thông tin cá nhân được che trước khi gửi cho mô hình AI. Nội dung thông báo chính thức: TBD (OPEN_DECISIONS §4)."
        confirmLabel="Đồng ý và tải lên"
        loading={consent.isPending}
        onConfirm={acceptConsent}
        onCancel={() => setPendingUpload(null)}
      />
    </ScCard>
  );
}

function CvRow({
  cv,
  uploading,
  onUpload,
  onOpen,
}: {
  cv: Cv;
  uploading: boolean;
  onUpload: () => void;
  onOpen: (cvId: string, versionId: string) => void;
}) {
  const versions = [...(cv.versions ?? [])].sort((a, b) => b.versionNo - a.versionNo);
  return (
    <li className="rounded-[8px] border border-sc-line p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-sm font-bold text-sc-ink">
          <FileText className="h-4 w-4 text-sc-primary" strokeWidth={1.8} />
          {cv.name}
        </span>
        <ScButton variant="outline" onClick={onUpload} disabled={uploading} leftIcon={<UploadCloud className="h-4 w-4" />}>
          {uploading ? 'Đang tải…' : 'Tải phiên bản'}
        </ScButton>
      </div>
      {versions.length === 0 ? (
        <p className="mt-2 text-xs text-sc-muted">Chưa có tệp nào.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {versions.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-2 text-sc-ink">
                Bản {v.versionNo}
                {v.createdAt && <span className="text-sc-muted">· {new Date(v.createdAt).toLocaleDateString('vi-VN')}</span>}
                <ScBadge kind={STATUS[v.parseStatus].kind} icon={null}>
                  {STATUS[v.parseStatus].label}
                </ScBadge>
              </span>
              <button
                type="button"
                onClick={() => onOpen(cv.id, v.id)}
                className="inline-flex items-center gap-1 font-semibold text-sc-primary hover:underline"
              >
                <Download className="h-3.5 w-3.5" /> Tải xuống
              </button>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
