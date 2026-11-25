'use client';

import { useState } from 'react';
import { Filter, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/field';
import { cn } from '@/utils/cn';

export interface FilterState {
  jobTypes: string[];
  locations: string[];
  isRemoteOnly: boolean;
  minMatch: number; // 0, 50, 75
}

interface JobFiltersProps {
  filters: FilterState;
  onChange: (filters: FilterState) => void;
  onReset: () => void;
  className?: string;
}

export function JobFilters({ filters, onChange, onReset, className }: JobFiltersProps) {
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const filterContent = (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-primary" strokeWidth={1.5} />
          <h3 className="text-sm font-semibold text-main">Bộ lọc tìm kiếm</h3>
        </div>
        <button
          onClick={onReset}
          className="text-xs text-muted hover:text-primary transition-colors font-medium"
        >
          Xoá bộ lọc
        </button>
      </div>

      {/* Độ phù hợp OKF */}
      <div className="space-y-2.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-muted block">
          Độ phù hợp OKF tối thiểu
        </label>
        <div className="space-y-1.5">
          {[
            { label: 'Tất cả mức độ', val: 0 },
            { label: 'Từ 50% trở lên (Phù hợp vừa)', val: 50 },
            { label: 'Từ 75% trở lên (Phù hợp cao)', val: 75 },
          ].map((item) => (
            <label
              key={item.val}
              className="flex items-center gap-2 text-xs text-main cursor-pointer hover:text-primary select-none py-0.5"
            >
              <input
                type="radio"
                name="minMatch"
                checked={filters.minMatch === item.val}
                onChange={() => onChange({ ...filters, minMatch: item.val })}
                className="h-3.5 w-3.5 border-border text-primary accent-primary"
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Hình thức làm việc */}
      <div className="space-y-2.5 border-t border-border pt-4">
        <label className="text-xs font-semibold uppercase tracking-wider text-muted block">
          Hình thức việc làm
        </label>
        <div className="space-y-1.5">
          {[
            { id: 'INTERNSHIP', label: 'Thực tập sinh' },
            { id: 'FRESHER', label: 'Fresher' },
            { id: 'PART_TIME', label: 'Bán thời gian' },
            { id: 'JUNIOR', label: 'Junior' },
            { id: 'MIDDLE', label: 'Middle' },
            { id: 'SENIOR', label: 'Senior' },
          ].map((type) => {
            const checked = filters.jobTypes.includes(type.id);
            return (
              <label
                key={type.id}
                className="flex items-center gap-2 text-xs text-main cursor-pointer hover:text-primary select-none py-0.5"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => {
                    const newTypes = checked
                      ? filters.jobTypes.filter((t) => t !== type.id)
                      : [...filters.jobTypes, type.id];
                    onChange({ ...filters, jobTypes: newTypes });
                  }}
                  className="h-3.5 w-3.5 rounded-[4px] border-border text-primary accent-primary"
                />
                <span>{type.label}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Địa điểm */}
      <div className="space-y-2.5 border-t border-border pt-4">
        <label className="text-xs font-semibold uppercase tracking-wider text-muted block">
          Địa điểm làm việc
        </label>
        <div className="space-y-1.5">
          {['Đà Nẵng', 'Hồ Chí Minh', 'Hà Nội'].map((loc) => {
            const checked = filters.locations.includes(loc);
            return (
              <label
                key={loc}
                className="flex items-center gap-2 text-xs text-main cursor-pointer hover:text-primary select-none py-0.5"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => {
                    const newLocs = checked
                      ? filters.locations.filter((l) => l !== loc)
                      : [...filters.locations, loc];
                    onChange({ ...filters, locations: newLocs });
                  }}
                  className="h-3.5 w-3.5 rounded-[4px] border-border text-primary accent-primary"
                />
                <span>{loc}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Tùy chọn Remote */}
      <div className="border-t border-border pt-4">
        <Checkbox
          id="remote-only-filter"
          label={<span className="text-xs font-medium">Chỉ xem việc làm từ xa (Remote)</span>}
          checked={filters.isRemoteOnly}
          onChange={(e) => onChange({ ...filters, isRemoteOnly: e.target.checked })}
        />
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <Card className={cn('hidden lg:block w-64 shrink-0 self-start sticky top-20', className)}>
        {filterContent}
      </Card>

      {/* Mobile filter toggle button */}
      <div className="lg:hidden">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setMobileDrawerOpen(true)}
          leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.5} />}
        >
          Bộ lọc tìm kiếm
          {(filters.jobTypes.length > 0 ||
            filters.locations.length > 0 ||
            filters.isRemoteOnly ||
            filters.minMatch > 0) && (
            <span className="ml-1.5 rounded-full bg-primary text-white text-[10px] px-1.5 py-0.2">
              ●
            </span>
          )}
        </Button>

        {/* Mobile Bottom Sheet */}
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50">
            <div
              className="fixed inset-0 bg-[#14213D]/40 backdrop-blur-none"
              onClick={() => setMobileDrawerOpen(false)}
            />
            <div className="fixed inset-x-0 bottom-0 max-h-[85vh] rounded-t-card border-t border-border bg-surface p-5 shadow-modal overflow-y-auto">
              <div className="flex justify-between items-center mb-4">
                <span className="font-semibold text-main text-sm">Bộ lọc công việc</span>
                <button
                  onClick={() => setMobileDrawerOpen(false)}
                  className="rounded-control p-1 text-muted hover:bg-[#F3F2EE]"
                >
                  <X className="h-5 w-5" strokeWidth={1.5} />
                </button>
              </div>

              {filterContent}

              <div className="mt-6 border-t border-border pt-3">
                <Button
                  className="w-full"
                  size="md"
                  onClick={() => setMobileDrawerOpen(false)}
                >
                  Áp dụng bộ lọc
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

