'use client';

import { useState } from 'react';
import { Building2, CalendarRange, Minus, Plus, Users } from 'lucide-react';
import { useToast } from '@/components/feedback/toast';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScFab } from '@/components/sc/fab';
import { ScField, ScInput, ScSelect } from '@/components/sc/field';

/**
 * FE-1 — Recruitment Posting theo UI Design Document v1.2, mục 2.1.15:
 * 1. Chào "Xin chào,"  2. "Nhu cầu tuyển dụng": Chọn vị trí chuyên môn / Cấp bậc /
 *    Thời gian tuyển dụng (date) / Số lượng cần tuyển (stepper - +) /
 *    Khoảng ngân sách (2 ô số) + radio "Công ty" / "Cá nhân"  3. Nút "Lưu"
 * 4. Minh hoạ đường chân trời  5. Floating button Trợ lý AI  6. Footer (qua layout).
 * Lưu tạm phía client + toast (API tin tuyển dụng thuộc sprint sau).
 */

const POSITIONS = [
  'IT Support',
  'Data Analyst Intern',
  'Frontend Developer Intern',
  'Backend Developer Intern',
  'Software Tester',
  'Business Analyst',
];
const LEVELS = ['Thực tập sinh', 'Fresher', 'Junior', 'Middle'];

export default function RecruitmentPostingPage() {
  const toast = useToast();

  const [position, setPosition] = useState('');
  const [level, setLevel] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [headcount, setHeadcount] = useState(1);
  const [budgetMin, setBudgetMin] = useState('5');
  const [budgetMax, setBudgetMax] = useState('10');
  const [budgetSource, setBudgetSource] = useState<'COMPANY' | 'PERSONAL'>('COMPANY');

  function save() {
    if (!position) {
      toast('Vui lòng chọn vị trí chuyên môn.', 'danger');
      return;
    }
    toast('Đã lưu nhu cầu tuyển dụng! Hệ thống sẽ gợi ý ứng viên phù hợp.', 'success');
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      {/* 1. Lời chào (mục 2.1.15.1) */}
      <div>
        <h1 className="text-2xl font-extrabold text-sc-ink">Xin chào,</h1>
        <p className="mt-1 text-sm text-sc-muted">
          Cho hệ thống biết nhu cầu tuyển dụng của bạn để nhận gợi ý ứng viên phù hợp nhất.
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_300px]">
        {/* 2. Nhu cầu tuyển dụng (mục 2.1.15.2–9) */}
        <ScCard className="p-5 sm:p-6">
          <h2 className="text-base font-bold text-sc-ink">Nhu cầu tuyển dụng</h2>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ScField label="Chọn vị trí chuyên môn" htmlFor="post-position">
              <ScSelect id="post-position" value={position} onChange={(e) => setPosition(e.target.value)}>
                <option value="">— Chọn vị trí —</option>
                {POSITIONS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </ScSelect>
            </ScField>
            <ScField label="Cấp bậc" htmlFor="post-level">
              <ScSelect id="post-level" value={level} onChange={(e) => setLevel(e.target.value)}>
                <option value="">— Chọn cấp bậc —</option>
                {LEVELS.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </ScSelect>
            </ScField>
          </div>

          {/* Thời gian tuyển dụng (input date + icon lịch) */}
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ScField label="Thời gian tuyển dụng — từ" htmlFor="post-from">
              <div className="relative">
                <ScInput
                  id="post-from"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="pr-9"
                />
                <CalendarRange className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sc-muted" strokeWidth={1.7} />
              </div>
            </ScField>
            <ScField label="Đến" htmlFor="post-to">
              <div className="relative">
                <ScInput
                  id="post-to"
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="pr-9"
                />
                <CalendarRange className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sc-muted" strokeWidth={1.7} />
              </div>
            </ScField>
          </div>

          {/* Số lượng cần tuyển — stepper -/+ (mục 2.1.15.6) */}
          <ScField label="Số lượng cần tuyển" htmlFor="post-headcount" className="mt-4">
            <div className="flex w-40 items-stretch overflow-hidden rounded-[4px] border-[0.5px] border-sc-input-line">
              <button
                type="button"
                onClick={() => setHeadcount((n) => Math.max(1, n - 1))}
                aria-label="Giảm số lượng"
                className="cursor-pointer border-r border-sc-line px-3 text-sc-muted transition-colors hover:bg-sc-surface/40 hover:text-sc-primary"
              >
                <Minus className="h-4 w-4" />
              </button>
              <input
                id="post-headcount"
                type="number"
                min={1}
                value={headcount}
                onChange={(e) => setHeadcount(Math.max(1, Number(e.target.value) || 1))}
                className="w-full bg-white px-3 py-2.5 text-center text-sm text-sc-ink outline-none"
              />
              <button
                type="button"
                onClick={() => setHeadcount((n) => n + 1)}
                aria-label="Tăng số lượng"
                className="cursor-pointer border-l border-sc-line px-3 text-sc-muted transition-colors hover:bg-sc-surface/40 hover:text-sc-primary"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </ScField>

          {/* Ngân sách + nguồn (mục 2.1.15.7–8) */}
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ScField label="Ngân sách từ (triệu VNĐ/tháng)" htmlFor="budget-min">
              <ScInput id="budget-min" type="number" min={0} value={budgetMin} onChange={(e) => setBudgetMin(e.target.value)} />
            </ScField>
            <ScField label="Đến (triệu VNĐ/tháng)" htmlFor="budget-max">
              <ScInput id="budget-max" type="number" min={0} value={budgetMax} onChange={(e) => setBudgetMax(e.target.value)} />
            </ScField>
          </div>

          <div className="mt-4">
            <span className="mb-2 block text-[13px] font-semibold text-sc-ink">Nguồn ngân sách</span>
            <div className="flex gap-6">
              {(
                [
                  { key: 'COMPANY', label: 'Công ty', icon: Building2 },
                  { key: 'PERSONAL', label: 'Cá nhân', icon: Users },
                ] as const
              ).map((opt) => (
                <label key={opt.key} className="inline-flex cursor-pointer items-center gap-2 text-sm text-sc-ink">
                  <input
                    type="radio"
                    name="budget-source"
                    checked={budgetSource === opt.key}
                    onChange={() => setBudgetSource(opt.key)}
                    className="h-4 w-4 accent-sc-primary"
                  />
                  <opt.icon className="h-4 w-4 text-sc-muted" strokeWidth={1.7} />
                  {opt.label}
                </label>
              ))}
            </div>
          </div>

          <div className="mt-6">
            <ScButton variant="primary" onClick={save}>
              Lưu
            </ScButton>
          </div>
        </ScCard>

        {/* 4. Minh hoạ (mục 2.1.15.10) */}
        <aside className="lg:sticky lg:top-36 lg:self-start">
          <ScCard className="flex flex-col items-center gap-4 p-6 text-center">
            <svg viewBox="0 0 200 120" className="w-full max-w-[220px]" aria-hidden="true">
              {/* skyline + người */}
              <rect x="0" y="96" width="200" height="24" fill="#153178" opacity="0.9" />
              <rect x="18" y="52" width="26" height="44" fill="#D0E7FF" />
              <rect x="52" y="36" width="30" height="60" fill="#FFFFFF" stroke="#E0E0E0" />
              <rect x="90" y="58" width="24" height="38" fill="#D0E7FF" />
              <rect x="122" y="28" width="34" height="68" fill="#FFFFFF" stroke="#E0E0E0" />
              <rect x="164" y="62" width="22" height="34" fill="#D0E7FF" />
              {/* ô cửa sổ */}
              <g fill="#153178" opacity="0.55">
                <rect x="58" y="44" width="6" height="6" /><rect x="70" y="44" width="6" height="6" />
                <rect x="58" y="58" width="6" height="6" /><rect x="70" y="58" width="6" height="6" />
                <rect x="130" y="38" width="6" height="6" /><rect x="142" y="38" width="6" height="6" />
                <rect x="130" y="52" width="6" height="6" /><rect x="142" y="52" width="6" height="6" />
              </g>
              {/* người vest */}
              <circle cx="100" cy="70" r="7" fill="#F2C9A9" />
              <path d="M88 96 C88 82 94 78 100 78 C106 78 112 82 112 96 Z" fill="#153178" />
              <path d="M100 78 L97 83 L100 92 L103 83 Z" fill="#FFFFFF" />
            </svg>
            <h3 className="text-sm font-bold text-sc-ink">Tuyển đúng người, nhanh hơn</h3>
            <p className="text-xs leading-relaxed text-sc-muted">
              Cung cấp đầy đủ nhu cầu tuyển dụng để hệ thống chấm điểm độ phù hợp và xếp hạng ứng viên tự động.
            </p>
          </ScCard>
        </aside>
      </div>

      <ScFab />
    </div>
  );
}
