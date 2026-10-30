'use client';

import { useState } from 'react';
import {
  Search,
  MapPin,
  FileText,
  Briefcase,
  Lightbulb,
  TrendingUp,
} from 'lucide-react';
import { MatchBadge } from '@/components/ui/match-badge';

const FEATURED_JOBS = [
  {
    id: 'fpt-1',
    title: 'IT Support',
    company: 'FPT Software',
    logoBg: 'bg-[#9A3412]',
    logoText: 'FPT',
    location: 'Đà Nẵng',
    jobType: 'Full-time',
    matchScore: 92,
  },
  {
    id: 'vng-1',
    title: 'Software Tester',
    company: 'VNG Corporation',
    logoBg: 'bg-[#C2410C]',
    logoText: 'VNG',
    location: 'Hà Nội',
    jobType: 'Full-time',
    matchScore: 87,
  },
  {
    id: 'tma-1',
    title: 'Business Analyst',
    company: 'TMA Solutions',
    logoBg: 'bg-[#0284C7]',
    logoText: 'TMA',
    location: 'Hồ Chí Minh',
    jobType: 'Full-time',
    matchScore: 85,
  },
  {
    id: 'nash-1',
    title: 'Frontend Developer',
    company: 'NashTech',
    logoBg: 'bg-[#B91C1C]',
    logoText: 'Nash',
    location: 'Đà Nẵng',
    jobType: 'Full-time',
    matchScore: 80,
  },
];

const POPULAR_SKILLS = ['Python', 'SQL', 'Javascript', 'React', 'Java', 'AWS'];

const MISSING_SKILLS = [
  { name: 'SQL', score: 85 },
  { name: 'Python', score: 70 },
  { name: 'React', score: 40 },
];

export default function HomePage() {
  const [keyword, setKeyword] = useState('');
  const [location, setLocation] = useState('');

  return (
    <div className="space-y-10">
      {/* 1. Hero Section with Cityscape Silhouette Backdrop */}
      <section className="relative overflow-hidden rounded-b-2xl bg-gradient-to-b from-[#102252] via-[#162E6B] to-[#1E3A8A] text-white pt-14 pb-24 px-4 sm:px-6 text-center">
        {/* Cityscape Silhouette Vector */}
        <div className="absolute inset-x-0 bottom-0 h-44 opacity-20 pointer-events-none flex items-end justify-center">
          <svg className="w-full h-full" preserveAspectRatio="none" viewBox="0 0 1200 200">
            <path
              fill="#FFFFFF"
              d="M0,200 L0,140 L50,140 L50,100 L90,100 L90,140 L130,140 L130,60 L180,60 L180,140 L230,140 L230,90 L280,90 L280,140 L340,140 L340,40 L400,40 L400,140 L470,140 L470,70 L530,70 L530,140 L600,140 L600,30 L660,30 L660,140 L720,140 L720,80 L780,80 L780,140 L840,140 L840,50 L910,50 L910,140 L970,140 L970,100 L1030,100 L1030,140 L1090,140 L1090,70 L1150,70 L1150,140 L1200,140 L1200,200 Z"
            />
          </svg>
        </div>

        <div className="relative z-10 max-w-4xl mx-auto space-y-4">
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white leading-tight">
            Tìm công việc phù hợp với bạn
          </h1>
          <p className="text-sm sm:text-base text-slate-200 max-w-2xl mx-auto leading-relaxed">
            Khám phá cơ hội nghề nghiệp, phân tích kỹ năng và định hướng phát triển nghề nghiệp.
          </p>

          {/* Floating Search Bar */}
          <form
            onSubmit={(e) => e.preventDefault()}
            className="mt-6 flex flex-col md:flex-row items-center bg-white rounded-xl md:rounded-full p-2 shadow-modal border border-white/20 max-w-3xl mx-auto text-slate-700"
          >
            <div className="flex items-center gap-2.5 px-4 py-2 w-full flex-1">
              <Search className="h-4 w-4 text-slate-400 shrink-0" />
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Vị trí, kỹ năng hoặc từ khóa"
                className="w-full text-xs sm:text-sm bg-transparent border-none outline-none placeholder:text-slate-400"
              />
            </div>

            <div className="hidden md:block h-7 w-[1px] bg-slate-200" />

            <div className="flex items-center gap-2.5 px-4 py-2 w-full md:w-60">
              <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Địa điểm"
                className="w-full text-xs sm:text-sm bg-transparent border-none outline-none placeholder:text-slate-400"
              />
            </div>

            <button
              type="button"
              disabled
              className="w-full md:w-auto px-8 py-2.5 bg-[#162E6B] opacity-90 text-white rounded-lg md:rounded-full text-xs sm:text-sm font-bold shadow-md cursor-not-allowed shrink-0"
              title="Nút tạm thời khóa theo yêu cầu"
            >
              Tìm việc
            </button>
          </form>
        </div>
      </section>

      {/* 2. 4 Feature Cards Bar (Overlapping container) - Non clickable per request */}
      <section className="max-w-6xl mx-auto px-4 -mt-16 relative z-20">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-white rounded-2xl p-4 shadow-card border border-slate-200">
          <div
            className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 bg-white cursor-not-allowed select-none opacity-90"
            title="Tạm khóa để bạn kiểm tra Đăng ký / Đăng nhập"
          >
            <div className="h-10 w-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <FileText className="h-5 w-5" />
            </div>
            <span className="font-bold text-xs sm:text-sm text-slate-800">
              AI phân tích CV
            </span>
          </div>

          <div
            className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 bg-white cursor-not-allowed select-none opacity-90"
            title="Tạm khóa để bạn kiểm tra Đăng ký / Đăng nhập"
          >
            <div className="h-10 w-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Briefcase className="h-5 w-5" />
            </div>
            <span className="font-bold text-xs sm:text-sm text-slate-800">
              Gợi ý việc làm
            </span>
          </div>

          <div
            className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 bg-white cursor-not-allowed select-none opacity-90"
            title="Tạm khóa để bạn kiểm tra Đăng ký / Đăng nhập"
          >
            <div className="h-10 w-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Lightbulb className="h-5 w-5" />
            </div>
            <span className="font-bold text-xs sm:text-sm text-slate-800">
              Phân tích kỹ năng
            </span>
          </div>

          <div
            className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 bg-white cursor-not-allowed select-none opacity-90"
            title="Tạm khóa để bạn kiểm tra Đăng ký / Đăng nhập"
          >
            <div className="h-10 w-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <TrendingUp className="h-5 w-5" />
            </div>
            <span className="font-bold text-xs sm:text-sm text-slate-800">
              Xu hướng tuyển dụng
            </span>
          </div>
        </div>
      </section>

      {/* 3. Việc làm nổi bật Section */}
      <section className="max-w-6xl mx-auto px-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-lg font-bold text-slate-900">Việc làm nổi bật</h2>
            <span className="text-xs font-semibold text-slate-400 cursor-not-allowed select-none">
              Xem tất cả →
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {FEATURED_JOBS.map((job) => (
              <div
                key={job.id}
                className="rounded-xl border border-slate-200 p-3.5 flex flex-col justify-between space-y-3 bg-white cursor-not-allowed select-none"
                title="Tạm khóa để kiểm tra Đăng ký / Đăng nhập"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`h-11 w-11 rounded-lg ${job.logoBg} text-white font-extrabold text-xs flex items-center justify-center shrink-0 shadow-xs`}
                  >
                    {job.logoText}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-xs sm:text-sm text-slate-900 truncate">
                      {job.title}
                    </h3>
                    <p className="text-[11px] text-slate-500 truncate">{job.company}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {job.location} · {job.jobType}
                    </p>
                  </div>
                </div>

                <div>
                  <MatchBadge score={job.matchScore} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Bottom Grid (2 Cards) */}
      <section className="max-w-6xl mx-auto px-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Left Card: Navy Blue Card */}
          <div className="rounded-2xl bg-[#162E6B] text-white p-6 sm:p-7 shadow-sm space-y-4 flex flex-col justify-between">
            <div>
              <h3 className="font-bold text-base sm:text-lg">Kỹ năng đang được tuyển dụng nhiều</h3>
              <p className="text-xs text-slate-300 mt-1">Các công nghệ có tần suất xuất hiện cao nhất thị trường</p>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              {POPULAR_SKILLS.map((skill) => (
                <span
                  key={skill}
                  className="rounded-full bg-white text-[#162E6B] px-4 py-1 text-xs font-bold shadow-sm cursor-not-allowed select-none"
                  style={{ color: '#162E6B' }}
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>

          {/* Right Card: White Card with Progress Bars */}
          <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-7 shadow-sm space-y-4 flex flex-col justify-between">
            <h3 className="font-bold text-base sm:text-lg text-slate-900">Bạn đang thiếu kỹ năng nào?</h3>

            <div className="space-y-3">
              {MISSING_SKILLS.map((s) => (
                <div key={s.name} className="flex items-center gap-3 text-xs font-semibold text-slate-700">
                  <span className="w-16 shrink-0">{s.name}</span>
                  <div className="flex-1 bg-slate-100 h-2.5 rounded-full overflow-hidden">
                    <div className="bg-[#162E6B] h-full rounded-full" style={{ width: `${s.score}%` }} />
                  </div>
                  <span className="w-10 text-right font-mono text-slate-500">{s.score}%</span>
                </div>
              ))}
            </div>

            <div className="pt-2">
              <span className="text-xs font-bold text-slate-400 cursor-not-allowed select-none">
                Xem chi tiết →
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
