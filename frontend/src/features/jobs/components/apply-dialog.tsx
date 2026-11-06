'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useToast } from '@/components/feedback/toast';
import { ScButton } from '@/components/sc/button';
import { ScField, ScSelect, ScTextarea } from '@/components/sc/field';
import { Dialog } from '@/components/ui/dialog';
import { ApiError } from '@/types/api';
import { useAppliedJobIds, useApply, useCvOptions } from '../api/jobs-api';
import type { ParseStatus } from '../types';

const MAX_COVER_LETTER = 4000;
const PARSE_LABEL: Record<ParseStatus, string> = {
  UPLOADED: 'đang chờ phân tích',
  PARSING: 'đang phân tích',
  PARSED: 'đã phân tích',
  FAILED: 'phân tích lỗi',
};

/** Ứng tuyển (ST-14): chọn 1 CV version + thư giới thiệu → POST /applications. */
export function ApplyDialog({ jobId, jobTitle, open, onClose }: { jobId: string; jobTitle: string; open: boolean; onClose: () => void }) {
  const toast = useToast();
  const cvs = useCvOptions(open);
  const appliedJobs = useAppliedJobIds(open);
  const apply = useApply();
  const [cvVersionId, setCvVersionId] = useState('');
  const [coverLetter, setCoverLetter] = useState('');
  const selected = cvVersionId || cvs.data?.[0]?.versionId || '';
  const hasApplied = appliedJobs.data?.includes(jobId) ?? false;

  function submit() {
    if (!selected || hasApplied) return;
    apply.mutate(
      { jobId, cvVersionId: selected, coverLetter: coverLetter.trim() || undefined },
      {
        onSuccess: () => {
          toast('Đã nộp đơn ứng tuyển. Theo dõi trạng thái ở mục "Đơn ứng tuyển".', 'success');
          setCoverLetter('');
          onClose();
        },
        onError: (e) =>
          toast(e instanceof ApiError && e.status === 409 ? 'Bạn đã ứng tuyển tin này rồi.' : e.message, 'danger'),
      },
    );
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Ứng tuyển"
      description={jobTitle}
      footer={
        <div className="flex justify-end gap-2">
          <ScButton variant="outline" onClick={onClose}>
            Huỷ
          </ScButton>
          <ScButton onClick={submit} disabled={!selected || hasApplied || appliedJobs.isPending || apply.isPending}>
            {hasApplied ? 'Đã ứng tuyển' : apply.isPending ? 'Đang gửi…' : 'Nộp đơn'}
          </ScButton>
        </div>
      }
    >
      {cvs.isPending && <p className="text-sm text-sc-muted">Đang tải CV của bạn…</p>}
      {cvs.isError && <p className="text-sm text-sc-danger-text">{cvs.error.message}</p>}
      {hasApplied && <p className="text-sm font-semibold text-sc-primary">Bạn đã nộp đơn cho công việc này.</p>}
      {cvs.isSuccess && cvs.data.length === 0 && (
        <p className="text-sm text-sc-muted">
          Bạn chưa có CV nào.{' '}
          <Link href="/student/cv" className="font-semibold text-sc-primary underline">
            Tải CV lên
          </Link>{' '}
          rồi quay lại ứng tuyển.
        </p>
      )}
      {cvs.isSuccess && cvs.data.length > 0 && (
        <div className="space-y-4">
          <ScField label="CV gửi kèm" htmlFor="apply-cv">
            <ScSelect id="apply-cv" value={selected} onChange={(e) => setCvVersionId(e.target.value)}>
              {cvs.data.map((v) => (
                <option key={v.versionId} value={v.versionId}>
                  {v.label} ({PARSE_LABEL[v.parseStatus]})
                </option>
              ))}
            </ScSelect>
          </ScField>
          <ScField label="Thư giới thiệu (không bắt buộc)" htmlFor="apply-letter" hint={`${coverLetter.length}/${MAX_COVER_LETTER}`}>
            <ScTextarea
              id="apply-letter"
              maxLength={MAX_COVER_LETTER}
              value={coverLetter}
              onChange={(e) => setCoverLetter(e.target.value)}
            />
          </ScField>
        </div>
      )}
    </Dialog>
  );
}
