'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  TrendingUp,
  TrendingDown,
  Briefcase,
  Search,
  Filter,
  ArrowRight,
  Sparkles,
  Building2,
  Calendar,
  Layers,
  ArrowUpRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataTable } from '@/components/ui/data-table';
import { PageHeader } from '@/components/layout/page-header';

interface SkillTrendItem {
  id: string;
  name: string;
  category: string;
  demandRate: number; // % of jobs requiring it
  growthYoY: number; // +24% etc
  salaryRange: string;
  activeJobsCount: number;
  topCompanies: string[];
}

const SKILL_DATA: SkillTrendItem[] = [
  {
    id: 's-1',
    name: 'React.js & Next.js',
    category: 'Frontend & Web',
    demandRate: 94,
    growthYoY: 18.5,
    salaryRange: '8.000.000 - 16.000.000 VNĐ',
    activeJobsCount: 420,
    topCompanies: ['VNG', 'MoMo', 'One Mount'],
  },
  {
    id: 's-2',
    name: 'Python & LLM / AI Engineering',
    category: 'AI & Data Science',
    demandRate: 91,
    growthYoY: 42.0,
    salaryRange: '10.000.000 - 22.000.000 VNĐ',
    activeJobsCount: 310,
    topCompanies: ['VinAI', 'FPT Software', 'Zalo AI'],
  },
  {
    id: 's-3',
    name: 'TypeScript & Node.js',
    category: 'Fullstack / Backend',
    demandRate: 88,
    growthYoY: 26.2,
    salaryRange: '9.000.000 - 18.000.000 VNĐ',
    activeJobsCount: 380,
    topCompanies: ['VNPay', 'KMS Technology', 'Tiki'],
  },
  {
    id: 's-4',
    name: 'Golang & Microservices',
    category: 'Backend & Cloud',
    demandRate: 79,
    growthYoY: 34.8,
    salaryRange: '12.000.000 - 25.000.000 VNĐ',
    activeJobsCount: 195,
    topCompanies: ['Giaohangtietkiem', 'VNG Games', 'Shopee'],
  },
  {
    id: 's-5',
    name: 'Flutter & React Native',
    category: 'Mobile App',
    demandRate: 72,
    growthYoY: 12.0,
    salaryRange: '7.500.000 - 15.000.000 VNĐ',
    activeJobsCount: 160,
    topCompanies: ['MB Bank', 'Viettel Digital', 'MoMo'],
  },
  {
    id: 's-6',
    name: 'Docker & Kubernetes (CI/CD)',
    category: 'DevOps & Cloud',
    demandRate: 68,
    growthYoY: 29.4,
    salaryRange: '10.000.000 - 20.000.000 VNĐ',
    activeJobsCount: 145,
    topCompanies: ['FPT Telecom', 'CMC Global'],
  },
  {
    id: 's-7',
    name: 'Automated Testing (Jest / Playwright)',
    category: 'Quality & Testing',
    demandRate: 64,
    growthYoY: 15.8,
    salaryRange: '7.000.000 - 14.000.000 VNĐ',
    activeJobsCount: 120,
    topCompanies: ['NashTech', 'NAB Innovation'],
  },
];

export default function SkillTrendsPage() {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [timeRange, setTimeRange] = useState<'30d' | '90d' | '1y'>('90d');
  const [searchQuery, setSearchQuery] = useState('');

  const categories = [
    { id: 'all', label: 'Tất cả lĩnh vực' },
    { id: 'Frontend & Web', label: 'Frontend & Web' },
    { id: 'AI & Data Science', label: 'AI & Data Science' },
    { id: 'Backend & Cloud', label: 'Backend & Cloud' },
    { id: 'Mobile App', label: 'Mobile' },
  ];

  const filteredSkills = SKILL_DATA.filter((skill) => {
    const matchesCat = selectedCategory === 'all' || skill.category.includes(selectedCategory);
    const matchesSearch =
      !searchQuery ||
      skill.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      skill.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-8">
      {/* Header */}
      <div className="rounded-2xl border border-sc-input-line/25 bg-white shadow-[0_1px_3px_rgba(21,49,120,0.05)] p-6 sm:p-8 shadow-subtle space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-primary">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Thị trường Tuyển dụng CNTT Việt Nam · Chuẩn OKF</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-main">
          Báo cáo Xu hướng Kỹ năng Tuyển dụng Công nghệ 2026
        </h1>
        <p className="text-sm text-muted max-w-2xl leading-relaxed">
          Dữ liệu thời gian thực được tổng hợp và phân tích từ hơn 10.000 tin tuyển dụng thực tập & fresher tại Việt Nam, giúp sinh viên định hình lộ trình học tập trúng đích.
        </p>

        {/* Global Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t border-border mt-4">
          <div>
            <span className="text-xs text-muted block">Kỹ năng tăng trưởng nhanh nhất</span>
            <div className="flex items-center gap-1.5 mt-1">
              <span className="text-base font-bold text-main">AI & LLM Tools</span>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                +42.0%
              </span>
            </div>
          </div>
          <div>
            <span className="text-xs text-muted block">Kỹ năng tuyển dụng nhiều nhất</span>
            <div className="flex items-center gap-1.5 mt-1">
              <span className="text-base font-bold text-main">React / Next.js</span>
              <span className="text-xs font-bold text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded border border-blue-200">
                94% Nhu cầu
              </span>
            </div>
          </div>
          <div>
            <span className="text-xs text-muted block">Mức phụ cấp thực tập TB</span>
            <div className="text-base font-bold text-main mt-1">6 - 12 triệu VNĐ</div>
          </div>
          <div>
            <span className="text-xs text-muted block">Số tin tuyển dụng khảo sát</span>
            <div className="text-base font-bold font-mono text-primary mt-1">1.450+ việc làm</div>
          </div>
        </div>
      </div>

      {/* Stripe-style Trends Visualizer (SVG Line Chart with subtle grid) */}
      <Card className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-primary">Biểu đồ đối soát</span>
            <h2 className="text-lg font-bold text-main mt-0.5">Xu hướng nhu cầu theo thời gian</h2>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-muted">Khoảng thời gian:</span>
            <div className="flex rounded-control bg-slate-100 p-1 text-xs">
              {(['30d', '90d', '1y'] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setTimeRange(r)}
                  className={`px-3 py-1 font-semibold rounded-control transition-colors cursor-pointer ${
                    timeRange === r ? 'bg-white text-primary shadow-xs' : 'text-muted hover:text-main'
                  }`}
                >
                  {r === '30d' ? '30 ngày' : r === '90d' ? 'Quý gần nhất' : '1 năm'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Minimal clean SVG Chart */}
        <div className="relative pt-2 pb-6">
          <div className="flex items-center justify-end gap-6 text-xs text-muted mb-3">
            <div className="flex items-center gap-1.5">
              <div className="h-2.5 w-2.5 rounded-full bg-blue-600" />
              <span className="font-medium text-main">React & Web</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="h-2.5 w-2.5 rounded-full bg-indigo-600" />
              <span className="font-medium text-main">AI & Data Analytics</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="h-2.5 w-2.5 rounded-full bg-amber-600" />
              <span className="font-medium text-main">Golang & Backend</span>
            </div>
          </div>

          {/* SVG Canvas */}
          <div className="w-full h-48 relative border-b border-l border-slate-200">
            {/* Grid lines */}
            <div className="absolute inset-0 flex flex-col justify-between pointer-events-none opacity-40">
              <div className="border-b border-dashed border-slate-200 w-full" />
              <div className="border-b border-dashed border-slate-200 w-full" />
              <div className="border-b border-dashed border-slate-200 w-full" />
              <div className="border-b border-dashed border-slate-200 w-full" />
            </div>

            <svg className="w-full h-full overflow-visible" viewBox="0 0 600 160" preserveAspectRatio="none">
              {/* Curve 1: React (Solid Blue) */}
              <path
                d="M 0 60 Q 150 50, 300 35 T 600 20"
                fill="none"
                stroke="#2563EB"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              {/* Curve 2: AI (Solid Indigo) */}
              <path
                d="M 0 110 Q 150 90, 300 55 T 600 28"
                fill="none"
                stroke="#4F46E5"
                strokeWidth="2.5"
                strokeDasharray="4 2"
                strokeLinecap="round"
              />
              {/* Curve 3: Golang (Amber) */}
              <path
                d="M 0 120 Q 150 105, 300 80 T 600 50"
                fill="none"
                stroke="#D97706"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>

          {/* X axis labels */}
          <div className="flex justify-between text-[11px] text-muted font-mono pt-2">
            <span>Tháng 1/2026</span>
            <span>Tháng 4/2026</span>
            <span>Tháng 7/2026</span>
            <span>Hiện tại (Tháng 10/2026)</span>
          </div>
        </div>
      </Card>

      {/* Filter and Top Skills Data Table */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {categories.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedCategory(c.id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold border transition-colors cursor-pointer ${
                  selectedCategory === c.id
                    ? 'bg-primary text-white border-primary shadow-xs'
                    : 'bg-white text-muted border-border hover:bg-slate-50 hover:text-main'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Lọc tên kỹ năng..."
              className="w-full rounded-control border border-border bg-white pl-8 pr-3 py-1 text-xs text-main focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        {/* Data Table */}
        <DataTable
          caption="Bảng xếp hạng kỹ năng theo nhu cầu tuyển dụng"
          rowKey={(r) => r.id}
          rows={filteredSkills}
          columns={[
            {
              key: 'name',
              header: 'Kỹ năng công nghệ',
              cell: (r) => (
                <div className="space-y-0.5">
                  <div className="font-bold text-main">{r.name}</div>
                  <div className="text-[11px] text-muted">{r.category}</div>
                </div>
              ),
            },
            {
              key: 'demandRate',
              header: 'Tần suất tuyển dụng',
              cell: (r) => (
                <div className="space-y-1 w-32">
                  <div className="flex justify-between text-xs font-bold text-main">
                    <span>{r.demandRate}%</span>
                  </div>
                  <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-primary h-full rounded-full" style={{ width: `${r.demandRate}%` }} />
                  </div>
                </div>
              ),
            },
            {
              key: 'growthYoY',
              header: 'Tăng trưởng (YoY)',
              cell: (r) => (
                <span className="inline-flex items-center gap-1 font-bold text-xs text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  <TrendingUp className="h-3 w-3" />
                  +{r.growthYoY}%
                </span>
              ),
            },
            {
              key: 'salary',
              header: 'Mức trợ cấp / lương',
              cell: (r) => <span className="font-semibold text-xs text-slate-800">{r.salaryRange}</span>,
            },
            {
              key: 'companies',
              header: 'Doanh nghiệp tuyển dụng tiêu biểu',
              cell: (r) => (
                <div className="flex flex-wrap gap-1 text-[11px]">
                  {r.topCompanies.map((c) => (
                    <span key={c} className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700 border border-slate-200">
                      {c}
                    </span>
                  ))}
                </div>
              ),
            },
            {
              key: 'action',
              header: '',
              align: 'right',
              cell: (r) => (
                <Link href={`/jobs?q=${encodeURIComponent(r.name.split(' ')[0])}`}>
                  <Button size="sm" variant="secondary" className="text-xs">
                    Xem {r.activeJobsCount} việc
                  </Button>
                </Link>
              ),
            },
          ]}
        />
      </div>

      {/* CTA Box */}
      <div className="rounded-card border border-blue-200 bg-blue-50/60 p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-main text-base">Bạn muốn biết hồ sơ của mình khớp bao nhiêu % với các kỹ năng trên?</h3>
          <p className="text-xs text-muted mt-0.5">Tải CV của bạn để đối soát trực tiếp với mô hình tri thức OKF.</p>
        </div>
        <Link href="/student/cv" className="shrink-0">
          <Button variant="primary" size="md" rightIcon={<ArrowRight className="h-4 w-4" />}>
            Thẩm định CV ngay
          </Button>
        </Link>
      </div>
    </div>
  );
}

