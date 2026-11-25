'use client';

import { useState } from 'react';
import { useToast } from '@/components/feedback/toast';
import { usePublicProfileSetting, useSetPublicProfile } from '../api/public-profile-api';

/** "Hồ sơ năng lực công khai": a shareable link with verified skill levels, no contact data, no CV. */
export function PublicProfileToggle() {
  const toast = useToast();
  const setting = usePublicProfileSetting();
  const set = useSetPublicProfile();
  const [copied, setCopied] = useState(false);
  const enabled = setting.data?.enabled ?? false;
  const link = setting.data?.slug && typeof window !== 'undefined' ? `${window.location.origin}/p/${setting.data.slug}` : null;

  function change(on: boolean) {
    set.mutate(on, {
      onSuccess: () => toast(on ? 'Đã tạo link hồ sơ năng lực công khai.' : 'Đã tắt; link cũ không còn mở được.', 'success'),
      onError: (e) => toast(e.message, 'danger'),
    });
  }

  async function copy() {
    if (!link) return;
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <label className="flex items-start gap-3">
        <input type="checkbox" className="mt-1 h-4 w-4" checked={enabled} disabled={setting.isPending || set.isPending}
          onChange={(e) => change(e.target.checked)} />
        <span className="text-sm">
          <span className="font-semibold text-slate-900">Hồ sơ năng lực công khai</span>
          <span className="mt-1 block text-slate-600">
            Tạo một link để gửi nhà tuyển dụng: tên, giới thiệu, kỹ năng đã xác thực qua bài đánh giá (bộ câu đã duyệt) và kỹ năng có
            trong CV. Không có email, số điện thoại hay file CV. Tắt thì link cũ hết hiệu lực ngay.
          </span>
        </span>
      </label>
      {link && (
        <div className="mt-3 flex flex-wrap items-center gap-2 pl-7 text-sm">
          <a href={link} target="_blank" rel="noreferrer" className="break-all font-semibold text-sc-primary hover:underline">{link}</a>
          <button type="button" onClick={copy} className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs hover:border-sc-primary">
            {copied ? 'Đã sao chép' : 'Sao chép'}
          </button>
        </div>
      )}
    </div>
  );
}
