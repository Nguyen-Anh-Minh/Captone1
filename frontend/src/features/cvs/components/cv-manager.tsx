'use client';

import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Download, FileText, Pencil, Plus, Trash2, UploadCloud, X, Check } from 'lucide-react';
import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { ScBadge } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScInput } from '@/components/sc/field';
import { ConfirmDialog } from '@/components/ui/dialog';
import { ApiError } from '@/types/api';
import { useCreateCv, useCvDownloadUrl, useDeleteCv, useGiveConsent, useMyCvs, useRenameCv, useUploadCvVersion } from '../api/cvs-api';
import type { Cv, ParseStatus } from '../types';

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_NAME = 120;
const ACCEPT = '.pdf,.docx,.jpg,.jpeg,.png,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png';

const STATUS: Record<ParseStatus, { label: string; kind: 'success' | 'error' | 'match' | 'neutral' }> = {
  UPLOADED: { label: 'Đã tải lên — chờ phân tích', kind: 'neutral' },
  PARSING: { label: 'AI đang phân tích…', kind: 'match' },
  PARSED: { label: 'Đã phân tích', kind: 'success' },
  FAILED: { label: 'Phân tích lỗi — hãy tải lại', kind: 'error' },
};

/** Client check before upload; Core enforces the same policy (PDF/DOCX/JPG/PNG ≤ 10 MB, images read by OCR). */
function fileProblem(file: File): string | null {
  if (!/\.(pdf|docx|jpe?g|png)$/i.test(file.name)) return 'Chỉ nhận tệp PDF, DOCX hoặc ảnh JPG/PNG.';
  if (file.size > MAX_BYTES) return 'Tệp vượt quá 10 MB.';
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
  const uploadInFlight = useRef(false);
  const [target, setTarget] = useState<string | null>(null);
  const [pendingUpload, setPendingUpload] = useState<{ cvId: string; file: File } | null>(null);
  const [name, setName] = useState('');

  function send(cvId: string, file: File) {
    // A ref locks synchronously, so a rapid double-click/change event cannot POST twice
    // before React Query has rendered the pending state and disabled the button.
    if (uploadInFlight.current) return;
    uploadInFlight.current = true;
    upload.mutate(
      { cvId, file },
      {
        onSuccess: () => toast('Đã tải CV lên. AI đang phân tích, trạng thái sẽ tự cập nhật.', 'success'),
        onError: (e) => {
          if (e instanceof ApiError && e.status === 428) setPendingUpload({ cvId, file });
          else if (e instanceof ApiError && e.status === 415) {
            // Core explains which check failed (wrong type, not a real Word file, too large once unpacked).
            toast(e.message || 'Không nhận diện được tệp. Hãy chọn file PDF, DOCX hoặc ảnh JPG/PNG hợp lệ; chỉ đổi tên đuôi file là chưa đủ.', 'danger');
          }
          else toast(e.message, 'danger');
        },
        onSettled: () => { uploadInFlight.current = false; },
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
      <h2 className="text-[18px] font-bold text-sc-primary">CV đã tải lên</h2>
      <p className="mt-1 text-xs text-sc-muted">Mỗi tài khoản chỉ có một CV. Bản 1, Bản 2… là lịch sử các lần cập nhật của cùng CV; PDF/DOCX hoặc ảnh JPG/PNG (đọc bằng OCR) tối đa 10 MB.</p>

      {cvs.isSuccess && cvs.data.length === 0 && (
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
      )}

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
            <CvRow
              key={cv.id}
              cv={cv}
              uploading={upload.isPending && target === cv.id}
              onUpload={() => pick(cv.id)}
              onOpen={open}
            />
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
  const toast = useToast();
  const rename = useRenameCv();
  const remove = useDeleteCv();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(cv.name);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const versions = [...(cv.versions ?? [])].sort((a, b) => b.versionNo - a.versionNo);

  function saveName(e: FormEvent) {
    e.preventDefault();
    const nextName = name.trim();
    if (!nextName) return toast('Tên CV không được để trống.', 'danger');
    rename.mutate(
      { cvId: cv.id, name: nextName },
      {
        onSuccess: () => {
          setName(nextName);
          setEditing(false);
          toast('Đã cập nhật tên CV.', 'success');
        },
        onError: (error) => toast(error.message, 'danger'),
      },
    );
  }

  function deleteCv() {
    remove.mutate(cv.id, {
      onSuccess: () => {
        setConfirmDelete(false);
        toast('Đã xóa CV khỏi danh sách đang hoạt động.', 'success');
      },
      onError: (error) => toast(error.message, 'danger'),
    });
  }

  return (
    <li className="rounded-[8px] border border-sc-line p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {editing ? (
          <form onSubmit={saveName} className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <ScInput aria-label="Tên CV" maxLength={MAX_NAME} value={name} onChange={(e) => setName(e.target.value)} />
            <ScButton type="submit" disabled={rename.isPending} leftIcon={<Check className="h-4 w-4" />}>
              Lưu
            </ScButton>
            <ScButton type="button" variant="outline" disabled={rename.isPending} onClick={() => { setName(cv.name); setEditing(false); }} leftIcon={<X className="h-4 w-4" />}>
              Hủy
            </ScButton>
          </form>
        ) : (
          <span className="inline-flex min-w-0 items-center gap-2 text-[15px] font-bold text-sc-ink">
            <FileText className="h-4 w-4 shrink-0 text-sc-primary" strokeWidth={1.8} />
            <span className="break-words">{cv.name}</span>
          </span>
        )}
        {!editing && (
          <div className="flex flex-wrap items-center gap-2">
            <ScButton variant="outline" onClick={() => { setName(cv.name); setEditing(true); }} disabled={uploading || remove.isPending} leftIcon={<Pencil className="h-4 w-4" />}>
              Sửa tên
            </ScButton>
            <ScButton variant="outline" onClick={() => setConfirmDelete(true)} disabled={uploading || remove.isPending} leftIcon={<Trash2 className="h-4 w-4" />}>
              Xóa CV
            </ScButton>
            <ScButton variant="outline" onClick={onUpload} disabled={uploading || remove.isPending} leftIcon={<UploadCloud className="h-4 w-4" />}>
              {uploading ? 'Đang tải…' : 'Tải phiên bản'}
            </ScButton>
          </div>
        )}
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
              {v.parseStatus === 'FAILED' && v.parseError && (
                <span className="order-last w-full text-sc-danger-text">Lý do: {v.parseError}</span>
              )}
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
      <ConfirmDialog
        open={confirmDelete}
        title="Xóa CV này?"
        message="CV sẽ bị ẩn khỏi danh sách đang hoạt động. Các phiên bản đã dùng trong đơn ứng tuyển được giữ lại để bảo toàn lịch sử ứng tuyển."
        confirmLabel="Xóa CV"
        danger
        loading={remove.isPending}
        onConfirm={deleteCv}
        onCancel={() => setConfirmDelete(false)}
      />
    </li>
  );
}
