'use client';

import { useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Dna, FlaskConical, Radar, Route } from 'lucide-react';
import { ScPageTitle } from '@/components/sc/page';
import { cn } from '@/utils/cn';
import { CareerDna } from './career-dna';
import { MobilityMap } from './mobility-map';
import { SkillRadar } from './skill-radar';
import { WhatIfSimulator } from './what-if-simulator';

type Tab = 'dna' | 'mobility' | 'radar' | 'simulate';
const TABS: { key: Tab; label: string; icon: typeof Dna }[] = [
  { key: 'dna', label: 'Career DNA', icon: Dna },
  { key: 'mobility', label: 'Hướng nghề nghiệp', icon: Route },
  { key: 'radar', label: 'Cơ hội kỹ năng', icon: Radar },
  { key: 'simulate', label: 'Mô phỏng nghề nghiệp', icon: FlaskConical },
];

/** Student "Bản đồ nghề nghiệp": Career DNA, Skill Opportunity Radar and the What-If Simulator on one page. */
export function CareerPage() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const initial = params.get('tab') as Tab | null;
  const [tab, setTab] = useState<Tab>(initial && TABS.some((t) => t.key === initial) ? initial : 'dna');
  const [seed, setSeed] = useState<{ jobId?: string; skillIds?: number[]; key: number }>({
    jobId: params.get('jobId') ?? undefined, key: 0,
  });

  function go(next: Tab) {
    setTab(next);
    router.replace(`${pathname}?tab=${next}`, { scroll: false });
  }
  function simulate(skillIds: number[]) {
    setSeed((s) => ({ jobId: s.jobId, skillIds, key: s.key + 1 }));
    go('simulate');
  }

  return (
    <div className="space-y-6">
      <ScPageTitle title="Bản đồ nghề nghiệp" description="Kỹ năng của bạn trên cây ngành nghề, kỹ năng thị trường đang cần, và điểm phù hợp giả định nếu học thêm." />
      <div role="tablist" aria-label="Bản đồ nghề nghiệp" className="-mx-4 flex gap-1 overflow-x-auto border-b border-slate-200 px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button key={key} role="tab" type="button" aria-selected={tab === key} onClick={() => go(key)}
            className={cn('-mb-px inline-flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-[14px] font-semibold transition-colors duration-fast',
              tab === key ? 'border-sc-primary text-sc-primary' : 'border-transparent text-slate-500 hover:text-slate-900')}>
            <Icon className="h-4 w-4" aria-hidden="true" /> {label}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="animate-fade-up">
        {tab === 'dna' && <CareerDna onSimulate={simulate} />}
        {tab === 'mobility' && <MobilityMap onSimulate={simulate} />}
        {tab === 'radar' && <SkillRadar onSimulate={(id) => simulate([id])} />}
        {tab === 'simulate' && <WhatIfSimulator key={seed.key} initialJobId={seed.jobId} initialSkillIds={seed.skillIds} />}
      </div>
    </div>
  );
}
