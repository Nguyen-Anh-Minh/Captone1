'use client';

import { Fragment, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Briefcase, Building2, Compass, Flame, Search, Sparkles, Star } from 'lucide-react';
import { useSessionRole } from '@/hooks/use-session-role';
import { cn } from '@/utils/cn';
import { featuredJobs, useRecommendedJobs, useSearchDiscover, useSearchSuggest } from '../api/jobs-api';
import { formatSalaryShort } from '../utils/format';

const DEBOUNCE_MS = 180;
/** Accent- and case-insensitive form, for highlighting the typed text ("lap trinh" matches "Lập trình"). */
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

function Mark({ text, q }: { text: string; q: string }) {
  const i = q ? fold(text).indexOf(fold(q.trim())) : -1;
  if (i < 0) return <>{text}</>;
  const n = q.trim().length;
  return <>{text.slice(0, i)}<mark className="rounded bg-sc-info-bg px-0.5 font-semibold text-sc-primary">{text.slice(i, i + n)}</mark>{text.slice(i + n)}</>;
}

type Option = { key: string; group: string; icon: typeof Search; label: ReactNode; hint?: string; chips?: string[]; go: () => void };

/**
 * Search box with suggestions by context (2026-12): while typing, a panel under the box lists matching skills (with
 * the number of open jobs and related skills from the ontology), open jobs, companies and career roles, plus a row of
 * related searches. Arrow keys + Enter, Esc closes; picking a term searches it, picking a job opens it.
 */
export function KeywordSuggest({ name = 'q', defaultValue = '', placeholder, className, onPick }: {
  name?: string; defaultValue?: string; placeholder: string; className?: string; onPick: (term: string) => void;
}) {
  const router = useRouter();
  const listId = useId();
  const [value, setValue] = useState(defaultValue);
  const [debounced, setDebounced] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => { setValue(defaultValue); }, [defaultValue]);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value.trim()), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [value]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const suggest = useSearchSuggest(debounced);
  const data = suggest.data;
  // Focused with nothing typed: popular keywords, newest postings and (candidate with a CV) the jobs that fit it.
  const role = useSessionRole();
  const blank = open && value.trim() === '';
  const discover = useSearchDiscover(blank);
  const recommended = useRecommendedJobs(blank && role === 'STUDENT');
  const forYou = [...featuredJobs(recommended.data?.items).values()].slice(0, 3);

  const pick = (term: string) => { setValue(term); setOpen(false); onPick(term); };

  const options = useMemo<Option[]>(() => {
    if (!data) return [];
    return [
      ...data.skills.map((s) => ({
        key: `s${s.id}`, group: 'Kỹ năng', icon: Sparkles, label: <Mark text={s.name} q={debounced} />,
        hint: s.openJobs ? `${s.openJobs} việc đang tuyển` : 'Chưa có tin đang tuyển', chips: s.related, go: () => pick(s.name),
      })),
      ...data.jobs.map((j) => ({
        key: `j${j.id}`, group: 'Vị trí đang tuyển', icon: Briefcase, label: <Mark text={j.title} q={debounced} />,
        hint: [j.company, j.location].filter(Boolean).join(' · '), go: () => { setOpen(false); router.push(`/jobs/${j.id}`); },
      })),
      ...data.careers.map((c) => ({
        key: `c${c.id}`, group: 'Nghề nghiệp', icon: Compass, label: <Mark text={c.name} q={debounced} />,
        hint: c.skills.length ? `${c.industry} · cần ${c.skills.join(', ')}` : c.industry, go: () => pick(c.name),
      })),
      ...data.companies.map((c) => ({
        key: `o${c.id}`, group: 'Doanh nghiệp', icon: Building2, label: <Mark text={c.name} q={debounced} />,
        hint: `${c.openJobs} việc đang tuyển`, go: () => pick(c.name),
      })),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pick/router are stable for this render
  }, [data, debounced]);

  useEffect(() => { setActive(-1); }, [options]);

  const show = open && debounced.length >= 1 && (options.length > 0 || (data?.related.length ?? 0) > 0);

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (!show) { if (e.key === 'ArrowDown') setOpen(true); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => (i + 1) % options.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => (i <= 0 ? options.length - 1 : i - 1)); }
    else if (e.key === 'Escape') setOpen(false);
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); options[active].go(); }
    else if (e.key === 'Enter') setOpen(false);
  }

  const showDiscover = blank && !!discover.data && (discover.data.keywords.length > 0 || discover.data.jobs.length > 0 || forYou.length > 0);
  let lastGroup = '';
  return (
    <div ref={box} className="relative w-full">
      <input
        name={name} value={value} placeholder={placeholder} autoComplete="off" role="combobox" aria-label={placeholder}
        aria-expanded={show} aria-controls={listId} aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        onChange={(e) => { setValue(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={onKeyDown}
        className={cn('w-full bg-transparent text-[15px] text-sc-ink outline-none placeholder:text-sc-muted', className)}
      />
      {showDiscover && discover.data && (
        <div className="absolute -left-12 -right-4 top-[calc(100%+18px)] z-40 grid gap-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-popover md:grid-cols-2">
          <div className="min-w-0">
            {discover.data.keywords.length > 0 && (
              <>
                <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400"><Flame className="h-3.5 w-3.5" aria-hidden="true" />Từ khoá phổ biến</p>
                <div className="flex flex-wrap gap-1.5">
                  {discover.data.keywords.map((k) => (
                    <button key={`${k.kind}${k.term}`} type="button" onClick={() => pick(k.term)}
                      className="rounded-full border border-slate-200 px-3 py-1 text-[13px] text-slate-700 hover:border-sc-primary hover:text-sc-primary">
                      {k.term} <span className="text-[11px] text-slate-400">{k.openJobs}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
            {forYou.length > 0 && (
              <>
                <p className="mb-1.5 mt-4 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400"><Star className="h-3.5 w-3.5" aria-hidden="true" />Hợp với CV của bạn</p>
                <ul>
                  {forYou.map((r) => (
                    <li key={r.job.id}>
                      <button type="button" onClick={() => { setOpen(false); router.push(`/jobs/${r.job.id}`); }}
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-slate-50">
                        <span className="min-w-0"><span className="block truncate text-[13px] font-semibold text-sc-ink">{r.job.title}</span>
                          <span className="block truncate text-[12px] text-slate-500">{r.job.companyName}</span></span>
                        {r.overallScore != null && <span className="shrink-0 rounded-full bg-sc-info-bg px-2 py-0.5 text-[12px] font-bold text-sc-primary">{Math.round(r.overallScore)}%</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
          {discover.data.jobs.length > 0 && (
            <div className="min-w-0 md:border-l md:border-slate-100 md:pl-4">
              <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400"><Briefcase className="h-3.5 w-3.5" aria-hidden="true" />Việc làm mới</p>
              <ul>
                {discover.data.jobs.map((j) => (
                  <li key={j.id}>
                    <button type="button" onClick={() => { setOpen(false); router.push(`/jobs/${j.id}`); }}
                      className="w-full rounded-lg px-2 py-1.5 text-left hover:bg-slate-50">
                      <span className="block truncate text-[13px] font-semibold text-sc-ink">{j.title}</span>
                      <span className="block truncate text-[12px] text-slate-500">{[j.company, j.location, formatSalaryShort(j)].filter(Boolean).join(' · ')}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      {show && data && (
        <div className="absolute -left-12 -right-4 top-[calc(100%+18px)] z-40 overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-popover sm:-left-12">
          <ul id={listId} role="listbox" className="max-h-[min(26rem,60vh)] overflow-y-auto py-1.5 [scrollbar-width:thin]">
            {options.map((o, i) => {
              const header = o.group !== lastGroup ? o.group : null;
              lastGroup = o.group;
              const Icon = o.icon;
              return (
                <Fragment key={o.key}>
                  {header && <li role="presentation" className="px-4 pb-1 pt-2.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">{header}</li>}
                  <li id={`${listId}-${i}`} role="option" aria-selected={i === active}>
                    <button type="button" onMouseEnter={() => setActive(i)} onClick={o.go}
                      className={cn('flex w-full items-start gap-3 px-4 py-2 text-left transition-colors', i === active ? 'bg-sc-info-bg/60' : 'hover:bg-slate-50')}>
                      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-sc-primary" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] text-sc-ink">{o.label}</span>
                        {o.hint && <span className="block truncate text-[12px] text-slate-500">{o.hint}</span>}
                        {o.chips && o.chips.length > 0 && (
                          <span className="mt-1 flex flex-wrap gap-1">
                            {o.chips.map((c) => <span key={c} className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">{c}</span>)}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                </Fragment>
              );
            })}
          </ul>
          {data.related.length > 0 && (
            <div className="border-t border-slate-100 px-4 py-2.5">
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">Tìm kiếm liên quan</p>
              <div className="flex flex-wrap gap-1.5">
                {data.related.map((t) => (
                  <button key={t} type="button" onClick={() => pick(t)}
                    className="inline-flex items-center gap-1 rounded-full border border-sc-surface bg-sc-info-bg/50 px-2.5 py-1 text-[12px] font-medium text-sc-primary hover:bg-sc-info-bg">
                    <Search className="h-3 w-3" aria-hidden="true" />{t}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
