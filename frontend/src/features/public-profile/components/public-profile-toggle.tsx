'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { RefreshCw } from 'lucide-react';
import { useToast } from '@/components/feedback/toast';
import { formatDate } from '@/utils/format';
import {
  usePublicProfileSetting, useSetPublicProfile, type PublicProfileInput, type PublicScope,
} from '../api/public-profile-api';

const DEFAULT_SCOPE: PublicScope = { cvSkills: true, education: false, experience: false, certifications: false };
const SCOPE_LABEL: Record<keyof PublicScope, string> = {
  cvSkills: 'Kỹ năng có trong CV',
  education: 'Học vấn (bản bạn đã xác nhận)',
  experience: 'Kinh nghiệm (bản bạn đã xác nhận)',
  certifications: 'Chứng chỉ (bản bạn đã xác nhận)',
};
const EXPIRY: { days: 0 | 7 | 30 | 90; label: string }[] = [
  { days: 7, label: '7 ngày' }, { days: 30, label: '30 ngày' }, { days: 90, label: '90 ngày' }, { days: 0, label: 'Đến khi tôi tắt' },
];

/**
 * "Hồ sơ năng lực công khai" (Skill Passport): a shareable link with verified skill levels and the sections the student
 * picks; no contact data, no CV file. Options: link lifetime, shared sections, a new link (old one dies at once).
 */
export function PublicProfileToggle() {
  const toast = useToast();
  const setting = usePublicProfileSetting();
  const set = useSetPublicProfile();
  const [copied, setCopied] = useState(false);
  const [scope, setScope] = useState<PublicScope>(DEFAULT_SCOPE);
  const [days, setDays] = useState<0 | 7 | 30 | 90>(30);
  const s = setting.data;
  const enabled = s?.enabled ?? false;
  const link = s?.slug && typeof window !== 'undefined' ? `${window.location.origin}/p/${s.slug}` : null;

  useEffect(() => { if (s?.scope) setScope(s.scope); }, [s?.scope]);
  // An existing link without expiry shows "Đến khi tôi tắt"; a new link defaults to 30 days.
  useEffect(() => { if (s?.enabled && !s.expiresAt) setDays(0); }, [s?.enabled, s?.expiresAt]);

  function save(input: PublicProfileInput, ok: string) {
    set.mutate(input, { onSuccess: () => toast(ok, 'success'), onError: (e) => toast(e.message, 'danger') });
  }

  async function copy() {
    if (!link) return;
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ }
  }

  const busy = setting.isPending || set.isPending;
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <label className="flex items-start gap-3">
        <input type="checkbox" className="mt-1 h-4 w-4" checked={enabled} disabled={busy}
          onChange={(e) => e.target.checked
            ? save({ enabled: true, expiresInDays: days, scope }, 'Đã tạo link hồ sơ năng lực công khai.')
            : save({ enabled: false }, 'Đã tắt; link cũ không còn mở được.')} />
        <span className="text-sm">
          <span className="font-semibold text-slate-900">Hồ sơ năng lực công khai</span>
          <span className="mt-1 block text-slate-600">
            Một link để gửi nhà tuyển dụng: tên, giới thiệu, kỹ năng đã xác thực qua bài đánh giá và những phần bạn chọn bên dưới.
            Không có email, số điện thoại hay file CV. Tắt thì link cũ hết hiệu lực ngay.
          </span>
        </span>
      </label>

      <div className="mt-3 space-y-3 pl-7 text-sm">
        <fieldset>
          <legend className="text-[13px] font-semibold text-slate-700">Chia sẻ thêm</legend>
          <div className="mt-1 grid grid-cols-1 gap-1 sm:grid-cols-2">
            {(Object.keys(SCOPE_LABEL) as (keyof PublicScope)[]).map((k) => (
              <label key={k} className="flex items-center gap-2 text-[13px] text-slate-700">
                <input type="checkbox" className="h-3.5 w-3.5" checked={scope[k]} disabled={busy}
                  onChange={(e) => {
                    const next = { ...scope, [k]: e.target.checked };
                    setScope(next);
                    if (enabled) save({ enabled: true, scope: next }, 'Đã cập nhật phần được chia sẻ.');
                  }} />
                {SCOPE_LABEL[k]}
              </label>
            ))}
          </div>
          {(scope.education || scope.experience || scope.certifications) && (
            <p className="mt-1 text-[12px] text-slate-500">
              Chỉ hiện phần bạn đã xác nhận ở <Link href="/student/profile/cv-review" className="font-semibold text-sc-primary hover:underline">Xem lại dữ liệu CV</Link>; chưa xác nhận thì để trống.
            </p>
          )}
        </fieldset>

        <label className="flex flex-wrap items-center gap-2 text-[13px] text-slate-700">Link có hiệu lực
          <select className="rounded-lg border border-slate-200 px-2 py-1 text-[13px]" value={days} disabled={busy}
            onChange={(e) => {
              const d = Number(e.target.value) as 0 | 7 | 30 | 90;
              setDays(d);
              if (enabled) save({ enabled: true, expiresInDays: d }, 'Đã đổi thời hạn link.');
            }}>
            {EXPIRY.map((x) => <option key={x.days} value={x.days}>{x.label}</option>)}
          </select>
          {enabled && (s?.expired
            ? <span className="font-semibold text-sc-danger-text">Link đã hết hạn</span>
            : <span className="text-slate-500">{s?.expiresAt ? `đến ${formatDate(s.expiresAt)}` : 'không hết hạn'}</span>)}
        </label>

        {link && (
          <div className="flex flex-wrap items-center gap-2">
            <a href={link} target="_blank" rel="noreferrer" className="break-all font-semibold text-sc-primary hover:underline">{link}</a>
            <button type="button" onClick={copy} className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs hover:border-sc-primary">
              {copied ? 'Đã sao chép' : 'Sao chép'}
            </button>
            <button type="button" disabled={busy}
              onClick={() => save({ enabled: true, regenerate: true }, 'Đã tạo link mới; link cũ không còn mở được.')}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs hover:border-sc-primary disabled:opacity-50">
              <RefreshCw className="h-3 w-3" aria-hidden="true" />Tạo link mới
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
