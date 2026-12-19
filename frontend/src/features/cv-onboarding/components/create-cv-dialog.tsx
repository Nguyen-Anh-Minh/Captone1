'use client';

import { useRef, useState, type ChangeEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ClipboardList, Loader2, UploadCloud } from 'lucide-react';
import { useToast } from '@/components/feedback/toast';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { ApiError } from '@/types/api';
import { useOnbConsent, useOnbUpload } from '../api/onboarding-api';

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPT = '.pdf,.docx,.jpg,.jpeg,.png,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png';

function fileProblem(file: File): string | null {
  if (!/\.(pdf|docx|jpe?g|png)$/i.test(file.name)) return 'Chỉ nhận tệp PDF, DOCX hoặc ảnh JPG/PNG.';
  if (file.size > MAX_BYTES) return 'Tệp vượt quá 10 MB.';
  return null;
}

/**
 * "Tạo CV": two choices, no CV name to type. Upload → the CV is created (named after the file) and the file sent,
 * then /student/cv/new shows the scan and the review form. Manual → the same review form without a CV.
 */
export function CreateCvDialog({ open, onClose, cvId }: { open: boolean; onClose: () => void; cvId: string | null }) {
  const router = useRouter();
  const toast = useToast();
  const upload = useOnbUpload();
  const consent = useOnbConsent();
  const input = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  const [needConsent, setNeedConsent] = useState<File | null>(null);

  function send(file: File) {
    if (busy.current) return;
    busy.current = true;
    upload.mutate({ file, cvId }, {
      onSuccess: () => { onClose(); router.push(`/student/cv/new?file=${encodeURIComponent(file.name)}`); },
      onError: (e) => {
        if (e instanceof ApiError && e.status === 428) setNeedConsent(file);
        else toast(e.message || 'Không tải được CV, hãy thử lại.', 'danger');
      },
      onSettled: () => { busy.current = false; },
    });
  }

  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const problem = fileProblem(file);
    if (problem) { toast(problem, 'danger'); return; }
    send(file);
  }

  const option = 'flex w-full items-start gap-4 rounded-[12px] border border-sc-line bg-white p-4 text-left transition hover:border-sc-primary hover:bg-sc-primary/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sc-primary disabled:opacity-60';

  return (
    <>
      <Dialog open={open && !needConsent} onClose={onClose} title="Tạo CV của bạn" description="Chọn cách bạn muốn bắt đầu. Bạn có thể chỉnh sửa mọi thông tin trước khi lưu vào hồ sơ.">
        <div className="space-y-3">
          <button type="button" className={option} disabled={upload.isPending} onClick={() => input.current?.click()}>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sc-primary/10 text-sc-primary">
              {upload.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <UploadCloud className="h-5 w-5" />}
            </span>
            <span>
              <span className="block text-[15px] font-bold text-sc-ink">{upload.isPending ? 'Đang tải CV lên…' : 'Tải CV lên'}</span>
              <span className="mt-0.5 block text-[13px] text-sc-muted">PDF, DOCX hoặc ảnh JPG/PNG, tối đa 10 MB. Hệ thống quét CV rồi điền sẵn hồ sơ để bạn kiểm tra.</span>
            </span>
          </button>
          <button type="button" className={option} disabled={upload.isPending} onClick={() => { onClose(); router.push('/student/cv/new?mode=manual'); }}>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sc-primary/10 text-sc-primary"><ClipboardList className="h-5 w-5" /></span>
            <span>
              <span className="block text-[15px] font-bold text-sc-ink">Tạo hồ sơ theo từng bước</span>
              <span className="mt-0.5 block text-[13px] text-sc-muted">Chưa có CV? Tự nhập chức danh, kỹ năng và mong muốn công việc.</span>
            </span>
          </button>
        </div>
        <input ref={input} type="file" accept={ACCEPT} className="hidden" onChange={onFile} />
      </Dialog>
      <ConfirmDialog
        open={needConsent !== null}
        title="Đồng ý cho AI xử lý CV?"
        message="CV của bạn sẽ được hệ thống AI đọc để rút kỹ năng và tính độ phù hợp với việc làm. Thông tin cá nhân được che trước khi gửi cho mô hình AI."
        confirmLabel="Đồng ý và tải lên"
        loading={consent.isPending || upload.isPending}
        onConfirm={() => consent.mutate(undefined, {
          onSuccess: () => { const f = needConsent; setNeedConsent(null); if (f) send(f); },
          onError: (e) => toast(e.message, 'danger'),
        })}
        onCancel={() => setNeedConsent(null)}
      />
    </>
  );
}
