'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Star } from 'lucide-react';
import { MatchBadge } from '@/components/ui/match-badge';

const SUGGESTED_JOBS = [
  {
    id: 'fpt-job',
    title: 'IT Support',
    company: 'FPT Software',
    location: 'Đà Nẵng',
    jobType: 'Full-time',
    salary: '8-12 triệu',
    matchScore: 93,
    logoBg: 'bg-[#9A3412]',
    logoText: 'FPT',
    starred: false,
  },
  {
    id: 'cmc-job',
    title: 'Software Tester',
    company: 'CMC Corporation',
    location: 'Hà Nội',
    jobType: 'Full-time',
    salary: '10-15 triệu',
    matchScore: 87,
    logoBg: 'bg-[#B91C1C]',
    logoText: 'CMC',
    starred: true,
  },
  {
    id: 'tma-job',
    title: 'Business Analyst',
    company: 'TMA Solutions',
    location: 'TP.HCM',
    jobType: 'Full-time',
    salary: '12-18 triệu',
    matchScore: 80,
    logoBg: 'bg-[#0284C7]',
    logoText: 'TMA',
    starred: false,
  },
];

const MISSING_SKILLS_LIST = [
  { name: 'Docker', score: 30 },
  { name: 'AWS', score: 35 },
  { name: 'Linux', score: 45 },
  { name: 'Networking', score: 52 },
];

export default function StudentDashboardPage() {
  const [selectedSkillTab, setSelectedSkillTab] = useState<'Python' | 'SQL' | 'React'>('Python');
  const [starredJobs, setStarredJobs] = useState<string[]>(['cmc-job']);

  function toggleStar(id: string) {
    setStarredJobs((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Header Greeting matching Image 5 */}
      <div className="space-y-0.5">
        <h1 className="text-2xl font-extrabold text-slate-900">
          Chào buổi sáng, Ngân Thi!
        </h1>
        <p className="text-xs text-slate-500">
          Hôm nay có 3 việc làm mới phù hợp với bạn.
        </p>
      </div>

      {/* 2. Top 3 Metric Cards with Circular Radial Progress Gauges matching Image 5 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Card 1: Match cao nhất (93%) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex items-center gap-4">
          <div className="relative h-16 w-16 shrink-0 flex items-center justify-center">
            <svg className="h-full w-full -rotate-90" viewBox="0 0 36 36">
              <path
                className="text-slate-100"
                strokeWidth="3.5"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
              <path
                className="text-[#2563EB]"
                strokeDasharray="93, 100"
                strokeWidth="3.5"
                strokeLinecap="round"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
            </svg>
            <span className="absolute font-extrabold text-xs text-slate-900">93%</span>
          </div>
          <div>
            <span className="text-xs text-slate-500 block font-medium">Match cao nhất</span>
            <span className="text-2xl font-extrabold text-slate-900 mt-0.5 block">93%</span>
          </div>
        </div>

        {/* Card 2: Kỹ năng đã có (6/10) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex items-center gap-4">
          <div className="relative h-16 w-16 shrink-0 flex items-center justify-center">
            <svg className="h-full w-full -rotate-90" viewBox="0 0 36 36">
              <path
                className="text-slate-100"
                strokeWidth="3.5"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
              <path
                className="text-[#059669]"
                strokeDasharray="60, 100"
                strokeWidth="3.5"
                strokeLinecap="round"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
            </svg>
            <span className="absolute font-extrabold text-xs text-slate-900">6/10</span>
          </div>
          <div>
            <span className="text-xs text-slate-500 block font-medium">Kỹ năng đã có</span>
            <span className="text-2xl font-extrabold text-slate-900 mt-0.5 block">6/10</span>
          </div>
        </div>

        {/* Card 3: Kỹ năng còn thiếu (4/10) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex items-center gap-4">
          <div className="relative h-16 w-16 shrink-0 flex items-center justify-center">
            <svg className="h-full w-full -rotate-90" viewBox="0 0 36 36">
              <path
                className="text-slate-100"
                strokeWidth="3.5"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
              <path
                className="text-[#E11D48]"
                strokeDasharray="40, 100"
                strokeWidth="3.5"
                strokeLinecap="round"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
            </svg>
            <span className="absolute font-extrabold text-xs text-slate-900">4/10</span>
          </div>
          <div>
            <span className="text-xs text-slate-500 block font-medium">Kỹ năng còn thiếu</span>
            <span className="text-2xl font-extrabold text-slate-900 mt-0.5 block">4/10</span>
          </div>
        </div>
      </div>

      {/* 3. Middle Row (2 Columns) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Việc làm gợi ý cho bạn (approx 60% = 7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">Việc làm gợi ý cho bạn</h2>
            <Link href="/jobs" className="text-xs font-semibold text-blue-600 hover:underline">
              Xem tất cả
            </Link>
          </div>

          <div className="space-y-3">
            {SUGGESTED_JOBS.map((job) => {
              const isStarred = starredJobs.includes(job.id);
              return (
                <div
                  key={job.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-100 hover:border-slate-200 hover:bg-slate-50/50 transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`h-10 w-10 rounded-lg ${job.logoBg} text-white font-extrabold text-xs flex items-center justify-center shrink-0 shadow-xs`}
                    >
                      {job.logoText}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-xs sm:text-sm text-slate-900 truncate">{job.title}</h3>
                      <p className="text-[11px] text-slate-500 truncate">
                        {job.company} · {job.location} · {job.jobType} · {job.salary}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <MatchBadge score={job.matchScore} />
                    <button
                      type="button"
                      onClick={() => toggleStar(job.id)}
                      className="p-1 text-slate-400 hover:text-blue-600 transition-colors cursor-pointer"
                    >
                      <Star
                        className="h-4 w-4"
                        fill={isStarred ? '#2563EB' : 'none'}
                        stroke={isStarred ? '#2563EB' : 'currentColor'}
                      />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Kỹ năng đang được tuyển & Trend Chart (approx 40% = 5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="space-y-2.5">
            <h2 className="text-sm font-bold text-slate-900">Kỹ năng đang được tuyển</h2>
            <div className="flex items-center gap-1.5">
              {(['Python', 'SQL', 'React'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setSelectedSkillTab(tab)}
                  className={`rounded-full px-3.5 py-1 text-xs font-bold transition-all cursor-pointer ${
                    selectedSkillTab === tab
                      ? 'bg-[#162E6B] text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {/* Minimal Line Chart with Dots matching Image 5 */}
          <div className="pt-2">
            <div className="flex items-start gap-2 h-44 relative">
              {/* Y axis numbers */}
              <div className="flex flex-col justify-between h-36 text-[10px] text-slate-400 font-mono pr-1 select-none">
                <span>90</span>
                <span>70</span>
                <span>50</span>
                <span>30</span>
              </div>

              {/* Chart Canvas */}
              <div className="flex-1 h-36 relative border-b border-slate-200">
                <svg className="w-full h-full overflow-visible" viewBox="0 0 240 100" preserveAspectRatio="none">
                  {/* Trend line */}
                  <polyline
                    fill="none"
                    stroke="#2563EB"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points="
                      10,65
                      45,55
                      80,50
                      115,45
                      150,40
                      185,32
                      220,25
                    "
                  />
                  {/* Points with dots */}
                  <circle cx="10" cy="65" r="3.5" fill="#2563EB" />
                  <circle cx="45" cy="55" r="3.5" fill="#2563EB" />
                  <circle cx="80" cy="50" r="3.5" fill="#2563EB" />
                  <circle cx="115" cy="45" r="3.5" fill="#2563EB" />
                  <circle cx="150" cy="40" r="3.5" fill="#2563EB" />
                  <circle cx="185" cy="32" r="3.5" fill="#2563EB" />
                  <circle cx="220" cy="25" r="3.5" fill="#2563EB" />
                </svg>

                {/* X axis labels (T1 - T7) */}
                <div className="absolute -bottom-5 inset-x-0 flex justify-between text-[10px] text-slate-400 font-mono px-1">
                  <span>T1</span>
                  <span>T2</span>
                  <span>T3</span>
                  <span>T4</span>
                  <span>T5</span>
                  <span>T6</span>
                  <span>T7</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Bottom Row (2 Columns) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Card: Kỹ năng còn thiếu (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-slate-900">Kỹ năng còn thiếu</h2>

          <div className="space-y-3">
            {MISSING_SKILLS_LIST.map((s) => (
              <div key={s.name} className="flex items-center gap-3 text-xs font-semibold text-slate-700">
                <span className="w-20 shrink-0">{s.name}</span>
                <div className="flex-1 bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-[#162E6B] h-full rounded-full" style={{ width: `${s.score}%` }} />
                </div>
                <span className="w-10 text-right font-mono text-slate-500">{s.score}%</span>
              </div>
            ))}
          </div>

          <div className="pt-2">
            <Link href="/student/cv" className="text-xs font-bold text-blue-600 hover:underline">
              Xem lộ trình phát triển →
            </Link>
          </div>
        </div>

        {/* Right Card: Hoạt động gần đây (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-slate-900">Hoạt động gần đây</h2>

          <ul className="space-y-2.5 text-xs text-slate-700">
            <li className="flex items-start gap-2">
              <span className="text-slate-400 font-bold">•</span>
              <span>Bạn đã ứng tuyển IT Support</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-slate-400 font-bold">•</span>
              <span>CV được cập nhật</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-slate-400 font-bold">•</span>
              <span>Lưu 2 việc làm mới</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
