'use client';

import { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Clock } from 'lucide-react';
import { ScBadge } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScChip } from '@/components/sc/chip';
import { ScDonut } from '@/components/sc/donut';
import { ScFab } from '@/components/sc/fab';
import { ScField, ScSelect } from '@/components/sc/field';

/**
 * FE-1 — Career Roadmap theo UI Design Document v1.2, mục 2.1.12:
 * 1. Tiêu đề "Lộ trình học kỹ năng"  2. Dropdown chọn vị trí mục tiêu
 * 3. Donut mức sẵn sàng (40%)  4. Thẻ bước học x12 (số bước, kỹ năng,
 *    badge ưu tiên, thời lượng, tài nguyên, nút "Đã học")
 * 5. "Kỹ năng bạn đã có" (chip x5)  7. Floating button Trợ lý AI  8. Footer (qua layout).
 * Dữ liệu minh hoạ phía client (chờ API lộ trình — chưa có trong FEATURE_MAP).
 */

interface RoadmapStep {
  step: number;
  skill: string;
  priority: 'CAO' | 'TRUNG BINH';
  duration: string;
  resources: string[];
}

const TARGET_JOBS = [
  'Data Analyst Intern',
  'IT Support',
  'Frontend Developer Intern',
  'Backend Developer Intern',
  'Software Tester',
] as const;

const ROADMAPS: Record<string, RoadmapStep[]> = {
  'Data Analyst Intern': [
    { step: 1, skill: 'Excel nâng cao', priority: 'CAO', duration: '2 tuần', resources: ['ExcelJet', 'Kaggle Exercises'] },
    { step: 2, skill: 'SQL cơ bản', priority: 'CAO', duration: '3 tuần', resources: ['SQLBolt', 'LeetCode SQL'] },
    { step: 3, skill: 'Thống kê mô tả', priority: 'TRUNG BINH', duration: '2 tuần', resources: ['Khan Academy'] },
    { step: 4, skill: 'Python (Pandas, NumPy)', priority: 'CAO', duration: '4 tuần', resources: ['Kaggle Learn', 'FreeCodeCamp'] },
    { step: 5, skill: 'Trực quan hoá dữ liệu', priority: 'CAO', duration: '2 tuần', resources: ['Tableau Public', 'Power BI'] },
    { step: 6, skill: 'SQL nâng cao & tối ưu', priority: 'TRUNG BINH', duration: '3 tuần', resources: ['Mode SQL Tutorial'] },
    { step: 7, skill: 'Dashboard BI', priority: 'TRUNG BINH', duration: '3 tuần', resources: ['Maven Analytics'] },
    { step: 8, skill: 'Machine Learning nhập môn', priority: 'TRUNG BINH', duration: '4 tuần', resources: ['Coursera ML'] },
    { step: 9, skill: 'Storytelling với dữ liệu', priority: 'TRUNG BINH', duration: '1 tuần', resources: ['Storytelling with Data'] },
    { step: 10, skill: 'Git & làm việc nhóm', priority: 'TRUNG BINH', duration: '1 tuần', resources: ['GitHub Skills'] },
    { step: 11, skill: 'A/B Testing', priority: 'CAO', duration: '2 tuần', resources: ['Reforge Guides'] },
    { step: 12, skill: 'Portfolio & phỏng vấn', priority: 'CAO', duration: '2 tuần', resources: ['GitHub Portfolio', 'Pramp'] },
  ],
  DEFAULT: [
    { step: 1, skill: 'Nền tảng chuyên ngành', priority: 'CAO', duration: '3 tuần', resources: ['Docs chính thức', 'FreeCodeCamp'] },
    { step: 2, skill: 'Công cụ & môi trường', priority: 'CAO', duration: '2 tuần', resources: ['Setup guide nội bộ'] },
    { step: 3, skill: 'Thực hành dự án nhỏ', priority: 'CAO', duration: '3 tuần', resources: ['Kaggle', 'GitHub'] },
    { step: 4, skill: 'Kỹ năng chuyên sâu 1', priority: 'TRUNG BINH', duration: '3 tuần', resources: ['Coursera'] },
    { step: 5, skill: 'Kỹ năng chuyên sâu 2', priority: 'TRUNG BINH', duration: '3 tuần', resources: ['Udemy'] },
    { step: 6, skill: 'Cơ sở dữ liệu', priority: 'CAO', duration: '2 tuần', resources: ['SQLBolt'] },
    { step: 7, skill: 'Networking cơ bản', priority: 'TRUNG BINH', duration: '2 tuần', resources: ['Cisco NetAcad'] },
    { step: 8, skill: 'Docker & triển khai', priority: 'CAO', duration: '2 tuần', resources: ['Docker Docs'] },
    { step: 9, skill: 'Kiểm thử & chất lượng', priority: 'TRUNG BINH', duration: '2 tuần', resources: ['Testing guides'] },
    { step: 10, skill: 'Git & làm việc nhóm', priority: 'TRUNG BINH', duration: '1 tuần', resources: ['GitHub Skills'] },
    { step: 11, skill: 'Kỹ năng mềm & tiếng Anh', priority: 'TRUNG BINH', duration: 'Liên tục', resources: ['ELSA', 'Toastmasters'] },
    { step: 12, skill: 'Portfolio & phỏng vấn', priority: 'CAO', duration: '2 tuần', resources: ['GitHub Portfolio', 'Pramp'] },
  ],
};

const LEARNED_SKILLS = ['Windows', 'Office', 'Networking', 'SQL cơ bản', 'Python cơ bản'];

export function RoadmapView() {
  const [target, setTarget] = useState<string>(TARGET_JOBS[0]);
  const [learned, setLearned] = useState<string[]>(LEARNED_SKILLS);

  const steps = useMemo(
    () => ROADMAPS[target] ?? ROADMAPS.DEFAULT,
    [target],
  );

  function toggleLearned(skill: string) {
    setLearned((prev) => (prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]));
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-sc-ink">Lộ trình học kỹ năng</h1>
          <p className="mt-1 text-sm text-sc-muted">
            Chọn vị trí mục tiêu để nhận lộ trình học theo thứ tự ưu tiên.
          </p>
        </div>
        <ScField label="Vị trí mục tiêu" htmlFor="roadmap-target" className="w-full sm:w-72">
          <ScSelect id="roadmap-target" value={target} onChange={(e) => setTarget(e.target.value)}>
            {TARGET_JOBS.map((j) => (
              <option key={j} value={j}>
                {j}
              </option>
            ))}
          </ScSelect>
        </ScField>
      </div>

      {/* Mức sẵn sàng (mục 2.1.12.3) */}
      <ScCard className="mt-6 flex flex-col items-center gap-6 p-6 sm:flex-row">
        <ScDonut value={40} centerLabel="Sẵn sàng" size={128} />
        <div className="flex-1 text-center sm:text-left">
          <h2 className="text-base font-bold text-sc-ink">
            Bạn đã sẵn sàng 40% cho vị trí {target}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-sc-muted">
            Hoàn thành các bước bên dưới theo thứ tự ưu tiên để tăng mức sẵn sàng.
            Các bước đánh dấu <b className="text-sc-primary">CAO</b> nên học trước.
          </p>
        </div>
      </ScCard>

      {/* 12 bước học (mục 2.1.12.4) */}
      <div className="mt-8 grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {steps.map((s) => {
          const isLearned = learned.includes(s.skill);
          return (
            <ScCard
              key={`${target}-${s.step}`}
              className={`p-4 ${isLearned ? 'border-sc-success-text/40' : ''}`}
            >
              <div className="flex items-start gap-3">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                    isLearned ? 'bg-sc-success-bg text-sc-success-text' : 'bg-sc-surface text-sc-primary'
                  }`}
                >
                  {s.step}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className={`text-sm font-bold ${isLearned ? 'text-sc-success-text line-through' : 'text-sc-ink'}`}>
                      {s.skill}
                    </h3>
                    <ScBadge kind={s.priority === 'CAO' ? 'error' : 'neutral'} icon={null}>
                      {s.priority === 'CAO' ? 'Ưu tiên cao' : 'Trung bình'}
                    </ScBadge>
                    <ScBadge kind="match" icon={<Clock className="h-3 w-3" />}>
                      {s.duration}
                    </ScBadge>
                  </div>
                  <div className="mt-2 flex items-start gap-1.5 text-xs text-sc-muted">
                    <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
                    <span>Tài nguyên: {s.resources.join(', ')}</span>
                  </div>
                  <div className="mt-3">
                    <ScChip
                      label={isLearned ? 'Đã học' : 'Đánh dấu đã học'}
                      selected={isLearned}
                      showCheck
                      onSelect={() => toggleLearned(s.skill)}
                    />
                  </div>
                </div>
              </div>
            </ScCard>
          );
        })}
      </div>

      {/* Kỹ năng bạn đã có (mục 2.1.12.5–6) */}
      <section className="mt-8">
        <h3 className="flex items-center gap-2 text-base font-bold text-sc-ink">
          <CheckCircle2 className="h-5 w-5 text-sc-success-text" strokeWidth={1.8} />
          Kỹ năng bạn đã có
        </h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {LEARNED_SKILLS.map((s) => (
            <ScChip key={s} label={s} selected showCheck />
          ))}
        </div>
      </section>

      <ScFab />
    </div>
  );
}
