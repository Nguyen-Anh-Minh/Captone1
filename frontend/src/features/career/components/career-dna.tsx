'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Dna as DnaIcon, FlaskConical, Share2 } from 'lucide-react';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScPanel } from '@/components/sc/page';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/format';
import { useDna, type DnaGroup } from '../api/career-api';

const KIND: Record<DnaGroup['kind'], string> = { SPECIALIZATION: 'Chuyên môn', JOB_FAMILY: 'Nhóm nghề', JOB_ROLE: 'Vị trí' };

/**
 * Career DNA (MASTER PROMPT §14): the student's current skills on the career taxonomy — industries, domains,
 * specializations they touch, what each one still asks for, and skills shared across domains. No percentages of
 * ability, no level, no personality reading.
 */
export function CareerDna({ onSimulate }: { onSimulate: (skillIds: number[]) => void }) {
  const dna = useDna();
  const [industry, setIndustry] = useState<string | null>(null);

  if (dna.isPending) return <LoadingSkeleton rows={5} className="[&>div]:h-24" />;
  if (dna.isError) return <ErrorState message={dna.error.message} onRetry={() => dna.refetch()} />;
  const d = dna.data;
  if (d.empty) {
    return <EmptyState icon={<DnaIcon className="h-6 w-6" />} title="Hồ sơ chưa có kỹ năng" description="Tải CV hoặc thêm kỹ năng trong hồ sơ để xem bản đồ nghề nghiệp."
      action={<ScButton href="/student/cv">Tải CV</ScButton>} />;
  }
  const current = d.industries.find((i) => i.name === (industry ?? d.primaryIndustry)) ?? d.industries[0];

  return (
    <div className="space-y-5">
      <ScCard className="p-5">
        <p className="text-[13px] text-sc-muted">Ngành chính theo kỹ năng hiện có</p>
        <p className="text-[22px] font-bold text-sc-primary">{d.primaryIndustry ?? 'Chưa xác định'}</p>
        <p className="mt-1 text-[13px] text-sc-muted">{d.totalSkills} kỹ năng trong hồ sơ · {d.industries.length} ngành liên quan · {d.shared.length} kỹ năng dùng chung nhiều lĩnh vực</p>
        {d.industries.length > 1 && (
          <div role="tablist" aria-label="Ngành" className="mt-3 flex flex-wrap gap-2">
            {d.industries.map((i) => (
              <button key={i.name} role="tab" type="button" aria-selected={current?.name === i.name} onClick={() => setIndustry(i.name)}
                className={cn('h-8 rounded-full border px-3 text-[13px] font-semibold', current?.name === i.name ? 'border-sc-primary bg-sc-primary text-white' : 'border-sc-line text-sc-primary hover:bg-sc-surface/50')}>
                {i.name} <span className="opacity-70">({i.ownedSkills})</span>
              </button>
            ))}
          </div>
        )}
      </ScCard>

      {current && current.domains.map((dom) => (
        <ScPanel key={dom.id} title={dom.name} description={`${dom.ownedSkills} kỹ năng của bạn thuộc lĩnh vực này`}
          actions={<Link href={`/jobs?sector=${encodeURIComponent(current.name)}`} className="text-[13px] font-semibold text-sc-primary hover:underline">Việc làm trong ngành</Link>}>
          {dom.groups.length === 0 ? <p className="text-[13px] text-sc-muted">Kỹ năng được gắn ở cấp lĩnh vực, chưa thuộc chuyên môn cụ thể.</p> : (
            <div className="grid gap-3 md:grid-cols-2">
              {dom.groups.map((g) => (
                <div key={g.nodeId} className="rounded-xl border border-sc-line p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sc-ink">{g.name}</p>
                      <p className="text-[12px] text-sc-muted">{KIND[g.kind]} · {formatNumber(g.openJobs)} tin đang mở cần kỹ năng nhóm này</p>
                    </div>
                  </div>
                  <p className="mt-3 text-[12px] font-semibold text-sc-muted">Bạn đã có</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">{g.ownedSkills.map((s) => <span key={s.skillId} className="rounded-full bg-sc-success-bg px-2.5 py-0.5 text-[12px] font-semibold text-sc-success-text">{s.name}</span>)}</div>
                  {g.missingSkills.length > 0 && (
                    <>
                      <p className="mt-3 text-[12px] font-semibold text-sc-muted">Cần bổ sung (theo số tin yêu cầu)</p>
                      <div className="mt-1 flex flex-wrap gap-1.5">{g.missingSkills.map((s) => <span key={s.skillId} className="rounded-full bg-sc-error-bg px-2.5 py-0.5 text-[12px] font-semibold text-sc-danger-text">{s.name} · {s.jobs}</span>)}</div>
                      <button type="button" onClick={() => onSimulate(g.missingSkills.slice(0, 3).map((s) => s.skillId))}
                        className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-sc-primary hover:underline">
                        <FlaskConical className="h-4 w-4" /> Mô phỏng nếu học {g.missingSkills.slice(0, 3).map((s) => s.name).join(', ')}
                      </button>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </ScPanel>
      ))}

      <div className="grid gap-5 md:grid-cols-2">
        <ScPanel title="Kỹ năng dùng chung" description="Thuộc từ hai lĩnh vực trở lên: hữu ích khi chuyển hướng.">
          {d.shared.length === 0 ? <p className="text-[13px] text-sc-muted">Chưa có.</p> : (
            <div className="flex flex-wrap gap-1.5">{d.shared.map((s) => <span key={s.skillId} className="inline-flex items-center gap-1 rounded-full bg-sc-info-bg px-2.5 py-1 text-[12px] font-semibold text-sc-primary"><Share2 className="h-3 w-3" />{s.name} · {s.domains} lĩnh vực</span>)}</div>
          )}
        </ScPanel>
        <ScPanel title="Chưa phân loại" description="Kỹ năng chưa được gắn vào cây ngành nghề (quản trị viên đang bổ sung).">
          {d.unclassified.length === 0 ? <p className="text-[13px] text-sc-muted">Không có.</p> : (
            <div className="flex flex-wrap gap-1.5">{d.unclassified.map((s) => <span key={s.skillId} className="rounded-full border border-sc-line px-2.5 py-1 text-[12px] text-sc-muted">{s.name}</span>)}</div>
          )}
        </ScPanel>
      </div>
      {d.note && <p className="text-[12px] text-sc-muted">{d.note}</p>}
    </div>
  );
}
