'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, MapPin, Video } from 'lucide-react';
import { ScCard } from '@/components/sc/card';
import { cn } from '@/utils/cn';
import type { CompanyInterview } from '../types';
import { applicantHref, INTERVIEW_ACTIVE, INTERVIEW_MODE_LABEL } from '../utils/transitions';

const DAY = 86_400_000;
const DAY_NAMES = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];

/** Monday 00:00 (local time) of the week containing `d`. */
export function weekStart(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const offset = (x.getDay() + 6) % 7; // Monday = 0
  return new Date(x.getTime() - offset * DAY);
}

/** Ids of active interviews whose time ranges overlap another active one (two interviews at once for the company). */
export function overlapping(items: CompanyInterview[]): Set<string> {
  const active = items.filter((i) => INTERVIEW_ACTIVE(i.status))
    .map((i) => ({ id: i.id, start: new Date(i.scheduledAt).getTime(), end: new Date(i.scheduledAt).getTime() + i.durationMin * 60_000 }))
    .sort((a, b) => a.start - b.start);
  const out = new Set<string>();
  for (let a = 0; a < active.length; a++) {
    for (let b = a + 1; b < active.length && active[b].start < active[a].end; b++) {
      out.add(active[a].id);
      out.add(active[b].id);
    }
  }
  return out;
}

const hhmm = (d: Date) => d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

/** "Lịch tuần" of /employer/interviews: one column per day, cancelled interviews hidden, overlaps flagged. */
export function InterviewWeek({ items }: { items: CompanyInterview[] }) {
  const [start, setStart] = useState(() => weekStart(new Date()));
  const clash = useMemo(() => overlapping(items), [items]);
  const end = new Date(start.getTime() + 7 * DAY);
  const days = Array.from({ length: 7 }, (_, k) => new Date(start.getTime() + k * DAY));
  const inWeek = items
    .filter((i) => i.status !== 'CANCELLED')
    .filter((i) => { const t = new Date(i.scheduledAt).getTime(); return t >= start.getTime() && t < end.getTime(); })
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const today = weekStart(new Date()).getTime() === start.getTime() ? new Date().toDateString() : null;
  const label = `${days[0].toLocaleDateString('vi-VN')} – ${days[6].toLocaleDateString('vi-VN')}`;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Tuần trước" onClick={() => setStart(new Date(start.getTime() - 7 * DAY))}
            className="rounded-lg border border-sc-line bg-white p-1.5 text-sc-primary hover:bg-sc-surface/50"><ChevronLeft className="h-4 w-4" /></button>
          <button type="button" onClick={() => setStart(weekStart(new Date()))}
            className="rounded-lg border border-sc-line bg-white px-3 py-1 text-[13px] font-semibold text-sc-primary hover:bg-sc-surface/50">Tuần này</button>
          <button type="button" aria-label="Tuần sau" onClick={() => setStart(new Date(start.getTime() + 7 * DAY))}
            className="rounded-lg border border-sc-line bg-white p-1.5 text-sc-primary hover:bg-sc-surface/50"><ChevronRight className="h-4 w-4" /></button>
          <span className="ml-2 text-[14px] font-semibold text-sc-ink">{label}</span>
        </div>
        <span className="text-[12px] text-sc-muted">{inWeek.length} buổi trong tuần · không hiện lịch đã huỷ</span>
      </div>
      <div className="grid grid-cols-1 gap-2 md:grid-cols-7">
        {days.map((d, k) => {
          const list = inWeek.filter((i) => new Date(i.scheduledAt).toDateString() === d.toDateString());
          return (
            <ScCard key={k} className={cn('min-h-[140px] p-2', today === d.toDateString() && 'ring-2 ring-sc-primary/40')}>
              <p className="mb-2 text-[12px] font-semibold text-sc-muted">{DAY_NAMES[k]} <span className="text-sc-ink">{d.getDate()}/{d.getMonth() + 1}</span></p>
              <ul className="space-y-1.5">
                {list.map((i) => {
                  const at = new Date(i.scheduledAt);
                  const until = new Date(at.getTime() + i.durationMin * 60_000);
                  return (
                    <li key={i.id}>
                      <Link href={applicantHref({ id: i.application.id, jobId: i.application.job.id })}
                        className={cn('block rounded-lg border px-2 py-1.5 text-[12px] hover:border-sc-primary',
                          clash.has(i.id) ? 'border-sc-danger-text/60 bg-sc-error-bg' : 'border-sc-line bg-sc-surface/40',
                          !INTERVIEW_ACTIVE(i.status) && 'opacity-60')}>
                        <span className="font-semibold text-sc-ink">{hhmm(at)}–{hhmm(until)}</span>
                        <span className="block truncate font-medium text-sc-primary">{i.candidateName ?? 'Ứng viên'}</span>
                        <span className="block truncate text-sc-muted">{i.application.job.title}</span>
                        <span className="mt-0.5 flex items-center gap-1 text-sc-muted">
                          {i.mode === 'ONLINE' ? <Video className="h-3 w-3" /> : <MapPin className="h-3 w-3" />}{INTERVIEW_MODE_LABEL[i.mode]}
                        </span>
                        {clash.has(i.id) && (
                          <span className="mt-0.5 flex items-center gap-1 font-semibold text-sc-danger-text"><AlertTriangle className="h-3 w-3" />Trùng giờ</span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </ScCard>
          );
        })}
      </div>
    </div>
  );
}
