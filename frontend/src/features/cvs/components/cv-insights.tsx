'use client';

import Link from 'next/link';
import { ArrowRight, Check, FileSearch, Sparkles, Target, UserRoundCheck } from 'lucide-react';
import { SkeletonItem } from '@/components/feedback/states';
import { ScCard } from '@/components/sc/card';
import { useCvExtractedSkills, useMyCvs } from '../api/cvs-api';

/**
 * "Kết quả phân tích CV": what happened to the latest CV (steps), the skills found in it and where to go next.
 * Real data only (GET /cvs, GET …/extracted-skills); hidden until a CV exists.
 */
export function CvInsights() {
  const cvs = useMyCvs();
  const cv = cvs.data?.[0];
  const versions = [...(cv?.versions ?? [])].sort((a, b) => b.versionNo - a.versionNo);
  const latest = versions[0];
  const parsed = versions.find((v) => v.parseStatus === 'PARSED');
  const skills = useCvExtractedSkills(cv?.id ?? '', parsed?.id ?? '', Boolean(parsed));
  if (!cv || !latest) return null;

  const list = skills.data?.skills ?? [];
  const inProfile = list.filter((s) => s.proficiency != null).length;
  const sure = list.filter((s) => (s.confidence ?? 1) >= 0.8).length;
  const steps = [
    { label: 'Tải lên', done: true, icon: FileSearch },
    { label: 'Phân tích', done: latest.parseStatus === 'PARSED', icon: Sparkles },
    { label: 'Đồng bộ hồ sơ', done: Boolean(parsed) && list.length > 0, icon: UserRoundCheck },
    { label: 'Gợi ý việc', done: Boolean(parsed), icon: Target },
  ];

  return (
    <ScCard className="mt-6 animate-fade-up p-6">
      <h2 className="text-[18px] font-bold text-sc-primary">Kết quả phân tích CV</h2>
      <ol className="mt-4 grid grid-cols-4 gap-2">
        {steps.map(({ label, done, icon: Icon }, i) => (
          <li key={label} className="flex flex-col items-center gap-1.5 text-center">
            <span className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${done ? 'bg-sc-success-bg text-sc-success-text' : 'bg-sc-line text-sc-muted'}`}>
              {done ? <Check className="h-5 w-5" strokeWidth={2.2} /> : <Icon className="h-5 w-5" strokeWidth={1.8} />}
            </span>
            <span className={`text-[12px] ${done ? 'font-semibold text-sc-ink' : 'text-sc-muted'}`}>{i + 1}. {label}</span>
          </li>
        ))}
      </ol>

      {parsed && (
        <>
          <div className="mt-5 grid grid-cols-3 gap-3">
            {[
              { label: 'Kỹ năng tìm thấy', value: list.length, tone: 'bg-sc-surface text-sc-primary' },
              { label: 'Đã vào hồ sơ có level', value: inProfile, tone: 'bg-sc-success-bg text-sc-success-text' },
              { label: 'Độ tin cậy cao', value: sure, tone: 'bg-sc-info-bg text-sc-title' },
            ].map((s) => (
              <div key={s.label} className={`rounded-xl px-4 py-3 ${s.tone}`}>
                <p className="text-[22px] font-bold leading-none">{skills.isPending ? '…' : s.value}</p>
                <p className="mt-1 text-[12px] opacity-90">{s.label}</p>
              </div>
            ))}
          </div>

          <div className="mt-5">
            <p className="text-[13px] font-semibold text-sc-ink">Kỹ năng hệ thống đọc được từ CV</p>
            {skills.isPending ? (
              <SkeletonItem className="mt-2 h-16 w-full" />
            ) : list.length === 0 ? (
              <p className="mt-2 text-[13px] text-sc-muted">Chưa nhận ra kỹ năng nào. Thêm mục "Kỹ năng" rõ ràng trong CV rồi tải phiên bản mới.</p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                {list.map((s) => (
                  <span key={s.id} title={s.evidence ?? undefined}
                    className={`rounded-full border px-3 py-1 text-[13px] ${(s.confidence ?? 1) >= 0.8 ? 'border-sc-success-text/40 bg-sc-success-bg/50 text-sc-ink' : 'border-sc-line text-sc-muted'}`}>
                    {s.name}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/jobs" className="inline-flex items-center gap-1.5 rounded-[10px] bg-sc-primary px-4 py-2 text-[14px] font-semibold text-white transition-colors hover:bg-sc-primary-hover">
              Xem việc phù hợp <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/assessments" className="inline-flex items-center gap-1.5 rounded-[10px] border border-sc-primary/70 px-4 py-2 text-[14px] font-semibold text-sc-primary transition-colors hover:bg-sc-surface/40">
              Xác thực kỹ năng bằng bài đánh giá
            </Link>
          </div>
        </>
      )}
    </ScCard>
  );
}
