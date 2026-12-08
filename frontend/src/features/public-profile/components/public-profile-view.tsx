'use client';

import { Award, BadgeCheck, Briefcase, GraduationCap, MapPin } from 'lucide-react';
import { EmptyState, LoadingSkeleton } from '@/components/feedback/states';
import { formatDate } from '@/utils/format';
import { usePublicProfile } from '../api/public-profile-api';

/** Public competency profile page (/p/<slug>): what an employer sees from the link the student shared. */
export function PublicProfileView({ slug }: { slug: string }) {
  const query = usePublicProfile(slug);
  if (query.isPending) return <LoadingSkeleton rows={3} />;
  if (query.isError) {
    return <EmptyState title="Không mở được hồ sơ" description="Link không đúng, đã hết hạn hoặc sinh viên đã tắt hồ sơ công khai." />;
  }
  const p = query.data;
  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h1 className="text-[26px] font-bold text-sc-primary">{p.fullName}</h1>
        {p.headline && <p className="mt-1 text-[15px] text-slate-700">{p.headline}</p>}
        <p className="mt-2 flex flex-wrap items-center gap-3 text-[13px] text-slate-500">
          {p.field && <span>{p.field}</span>}
          {p.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" aria-hidden="true" />{p.location}</span>}
        </p>
        {p.summary && <p className="mt-4 whitespace-pre-line text-[14px] leading-relaxed text-slate-700">{p.summary}</p>}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-[17px] font-semibold text-slate-900">Kỹ năng đã xác thực</h2>
        <p className="mt-1 text-[13px] text-slate-500">Kỹ năng đã qua bài kiểm tra kiến thức trên Smart Career (chỉ tính bộ câu do người soạn hoặc đã được admin duyệt). Không phải chứng chỉ nghề nghiệp.</p>
        {p.verifiedSkills.length === 0 ? (
          <p className="mt-3 text-[14px] text-slate-500">Chưa có kỹ năng nào được xác thực.</p>
        ) : (
          <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {p.verifiedSkills.map((s) => (
              <li key={s.name} className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2">
                <span className="inline-flex items-center gap-2 font-semibold text-slate-900">
                  <BadgeCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />{s.name}
                </span>
                <span className="text-[13px] text-emerald-800">Kiểm tra ngày {formatDate(s.verifiedAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {p.cvSkills.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-[17px] font-semibold text-slate-900">Kỹ năng có trong CV</h2>
          <p className="mt-1 text-[13px] text-slate-500">Do hệ thống đọc từ CV, chưa được kiểm tra bằng bài đánh giá.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {p.cvSkills.map((s) => <span key={s} className="rounded-full border border-slate-200 px-3 py-1 text-[13px] text-slate-700">{s}</span>)}
          </div>
        </section>
      )}
      {(p.education?.length || p.experience?.length || p.certifications?.length) ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-[17px] font-semibold text-slate-900">Thông tin từ CV do sinh viên xác nhận</h2>
          <p className="mt-1 text-[13px] text-slate-500">
            Hệ thống đọc từ CV, sinh viên đã kiểm tra và xác nhận{p.confirmedAt ? ` ngày ${formatDate(p.confirmedAt)}` : ''}. Đây là thông tin tự khai, chưa được xác minh với nhà trường hay đơn vị cấp.
          </p>
          <div className="mt-4 space-y-4 text-[14px]">
            {p.education && p.education.length > 0 && (
              <div>
                <p className="mb-1 flex items-center gap-1.5 font-semibold text-slate-900"><GraduationCap className="h-4 w-4" aria-hidden="true" />Học vấn</p>
                <ul className="space-y-1 text-slate-700">{p.education.map((e, i) => <li key={i}>{[e.school, e.degree, e.period, e.gpa && `GPA ${e.gpa}`].filter(Boolean).join(' · ')}</li>)}</ul>
              </div>
            )}
            {p.experience && p.experience.length > 0 && (
              <div>
                <p className="mb-1 flex items-center gap-1.5 font-semibold text-slate-900"><Briefcase className="h-4 w-4" aria-hidden="true" />Kinh nghiệm</p>
                <ul className="space-y-2 text-slate-700">
                  {p.experience.map((x, i) => (
                    <li key={i}>
                      {[x.role, x.organization, x.period].filter(Boolean).join(' · ')}
                      {x.highlights.length > 0 && <ul className="mt-0.5 list-disc pl-5 text-[13px] text-slate-600">{x.highlights.map((h) => <li key={h}>{h}</li>)}</ul>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {p.certifications && p.certifications.length > 0 && (
              <div>
                <p className="mb-1 flex items-center gap-1.5 font-semibold text-slate-900"><Award className="h-4 w-4" aria-hidden="true" />Chứng chỉ</p>
                <ul className="space-y-1 text-slate-700">{p.certifications.map((c, i) => <li key={i}>{[c.name, c.issuer, c.year].filter(Boolean).join(' · ')}</li>)}</ul>
              </div>
            )}
          </div>
        </section>
      ) : null}
      <p className="text-center text-[12px] text-slate-400">
        Hồ sơ năng lực do sinh viên chia sẻ qua Smart Career. Không bao gồm thông tin liên hệ.{p.expiresAt ? ` Link có hiệu lực đến ${formatDate(p.expiresAt)}.` : ''}
      </p>
    </div>
  );
}
