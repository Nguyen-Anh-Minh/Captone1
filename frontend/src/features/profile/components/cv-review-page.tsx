'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, BadgeCheck, Briefcase, CheckCircle2, FileUp, GraduationCap, Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScInput, ScTextarea } from '@/components/sc/field';
import { ScPageTitle } from '@/components/sc/page';
import { useCvReview, useSaveCvReview, type ReviewedCv } from '../api/cv-review-api';
import { regroupExperience } from '../utils/cv-lines';

type Edu = ReviewedCv['education'][number];
type Exp = ReviewedCv['experience'][number];
type Cert = ReviewedCv['certifications'][number];

const EMPTY: ReviewedCv = { education: [], experience: [], certifications: [] };
const newEdu = (): Edu => ({ school: '', degree: null, period: null, gpa: null });
const newExp = (): Exp => ({ role: '', organization: null, period: null, highlights: [] });
const newCert = (): Cert => ({ name: '', issuer: null, year: null });
const fmt = (iso: string) => new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });

/** Required names missing → the first problem as a sentence (the server checks again). */
function problem(d: ReviewedCv): string | null {
  if (d.education.some((e) => !e.school.trim())) return 'Mỗi mục học vấn cần tên trường.';
  if (d.experience.some((x) => !x.role.trim())) return 'Mỗi mục kinh nghiệm cần vị trí / vai trò.';
  if (d.certifications.some((c) => !c.name.trim())) return 'Mỗi chứng chỉ cần tên.';
  return null;
}

/**
 * /student/profile/cv-review — the student checks what was read from the CURRENT CV (education, experience,
 * certifications), corrects it and confirms it. The AI reading stays visible on the left for comparison and is never
 * changed; the confirmed copy is what the profile shows. Scoring still uses the AI reading (CV_REVIEW_CONFIRM_PLAN §7).
 */
export function CvReviewPage() {
  const query = useCvReview();
  const save = useSaveCvReview();
  const toast = useToast();
  const [draft, setDraft] = useState<ReviewedCv>(EMPTY);
  const [dirty, setDirty] = useState(false);
  const r = query.data;

  // Start from the saved copy, else the AI reading; reset when the CV version or the saved row changes.
  useEffect(() => {
    if (!r?.cvVersionId) return;
    // No saved copy yet: pre-fill from the AI reading, with line-per-item experience regrouped into jobs (same words,
    // utils/cv-lines.ts) so the student corrects 1 job instead of deleting 9 broken lines. The student still confirms.
    const start = r.saved ?? (r.ai ? { ...r.ai, experience: regroupExperience(r.ai.experience) } : EMPTY);
    setDraft(structuredClone(start));
    setDirty(false);
  }, [r?.cvVersionId, r?.rowVersion]); // eslint-disable-line react-hooks/exhaustive-deps

  const edit = (fn: (d: ReviewedCv) => void) => {
    setDraft((d) => { const next = structuredClone(d); fn(next); return next; });
    setDirty(true);
  };
  const invalid = useMemo(() => problem(draft), [draft]);

  if (query.isPending) return <ScCard className="p-6"><LoadingSkeleton rows={4} /></ScCard>;
  if (query.isError) return <ErrorState title="Chưa tải được dữ liệu CV" message={query.error.message} onRetry={() => query.refetch()} />;
  if (!r?.cvVersionId) {
    return (
      <ScCard className="flex flex-col items-center gap-3 p-10 text-center">
        <FileUp className="h-8 w-8 text-sc-primary" strokeWidth={1.6} aria-hidden="true" />
        <p className="text-[16px] font-bold text-sc-ink">Chưa có CV đã phân tích</p>
        <p className="max-w-md text-[14px] text-sc-muted">Tải CV lên trước, sau đó quay lại đây để kiểm tra dữ liệu hệ thống đọc được.</p>
        <ScButton href="/student/cv">Tải CV</ScButton>
      </ScCard>
    );
  }

  const submit = (confirm: boolean) => {
    if (invalid) { toast(invalid, 'danger'); return; }
    save.mutate({ cvVersionId: r.cvVersionId!, rowVersion: r.rowVersion, data: draft, confirm }, {
      onSuccess: () => toast(confirm ? 'Đã xác nhận. Hồ sơ hiển thị dữ liệu bạn vừa xác nhận.' : 'Đã lưu nháp.', 'success'),
      onError: (e) => toast(e.message, 'danger'),
    });
  };

  const state = r.confirmedAt
    ? <span className="inline-flex items-center gap-1.5 rounded-full bg-sc-success-bg px-3 py-1 text-[13px] font-semibold text-sc-success-text"><CheckCircle2 className="h-4 w-4" aria-hidden="true" />Đã xác nhận {fmt(r.confirmedAt)}</span>
    : r.saved
      ? <span className="rounded-full bg-sc-match-bg px-3 py-1 text-[13px] font-semibold text-sc-match-text">Bản nháp, chưa xác nhận</span>
      : <span className="rounded-full bg-sc-info-bg px-3 py-1 text-[13px] font-semibold text-sc-primary">Chưa xem lại</span>;

  return (
    <div className="space-y-5">
      <Link href="/student/profile" className="inline-flex items-center gap-1.5 text-[14px] font-medium text-sc-primary hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />Hồ sơ
      </Link>
      <ScPageTitle
        title="Xem lại dữ liệu đọc từ CV"
        description="Sửa những chỗ hệ thống đọc sai về học vấn, kinh nghiệm, chứng chỉ rồi bấm Xác nhận. Bản AI đọc được giữ nguyên bên trái để đối chiếu; điểm phù hợp việc làm vẫn tính theo bản AI đọc."
        actions={state}
      />

      {r.status === 'PENDING' && (
        <p className="rounded-xl bg-sc-info-bg px-4 py-2.5 text-[13px] text-sc-primary" role="status">
          AI vẫn đang đọc CV ở nền; bản bên trái có thể còn thiếu. Bạn vẫn có thể sửa và lưu.
        </p>
      )}
      {r.previous && !r.saved && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sc-line bg-white px-4 py-3 text-[14px]">
          <span>Bạn đã xác nhận dữ liệu của CV trước ({fmt(r.previous.confirmedAt)}). Dùng lại làm điểm bắt đầu?</span>
          <ScButton variant="outline" onClick={() => { setDraft(structuredClone(r.previous!.data)); setDirty(true); }}>Dùng lại bản cũ</ScButton>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <ScCard className="h-fit space-y-5 p-5">
          <p className="flex items-center gap-2 text-[15px] font-bold text-sc-title"><Sparkles className="h-4 w-4 text-sc-primary" aria-hidden="true" />AI đọc được</p>
          {r.ai ? <AiReading d={r.ai} /> : <p className="text-[14px] text-sc-muted">AI chưa đọc xong CV này.</p>}
        </ScCard>

        <ScCard className="space-y-6 p-5">
          <Block icon={<GraduationCap className="h-[18px] w-[18px]" />} title="Học vấn" onAdd={draft.education.length < 6 ? () => edit((d) => { d.education.push(newEdu()); }) : undefined}>
            {draft.education.map((e, i) => (
              <Item key={i} label={`Học vấn ${i + 1}`} onRemove={() => edit((d) => { d.education.splice(i, 1); })}>
                <ScInput aria-label="Tên trường" placeholder="Tên trường *" maxLength={200} value={e.school} onChange={(ev) => edit((d) => { d.education[i].school = ev.target.value; })} />
                <ScInput aria-label="Bằng cấp / ngành" placeholder="Bằng cấp / ngành" maxLength={200} value={e.degree ?? ''} onChange={(ev) => edit((d) => { d.education[i].degree = ev.target.value; })} />
                <div className="grid grid-cols-2 gap-2">
                  <ScInput aria-label="Thời gian" placeholder="Thời gian (vd. 2021 - 2025)" maxLength={60} value={e.period ?? ''} onChange={(ev) => edit((d) => { d.education[i].period = ev.target.value; })} />
                  <ScInput aria-label="GPA" placeholder="GPA" maxLength={40} value={e.gpa ?? ''} onChange={(ev) => edit((d) => { d.education[i].gpa = ev.target.value; })} />
                </div>
              </Item>
            ))}
          </Block>

          <Block icon={<Briefcase className="h-[18px] w-[18px]" />} title="Kinh nghiệm" onAdd={draft.experience.length < 10 ? () => edit((d) => { d.experience.push(newExp()); }) : undefined}>
            {draft.experience.map((x, i) => (
              <Item key={i} label={`Kinh nghiệm ${i + 1}`} onRemove={() => edit((d) => { d.experience.splice(i, 1); })}>
                <ScInput aria-label="Vị trí" placeholder="Vị trí / vai trò *" maxLength={200} value={x.role} onChange={(ev) => edit((d) => { d.experience[i].role = ev.target.value; })} />
                <div className="grid grid-cols-2 gap-2">
                  <ScInput aria-label="Tổ chức" placeholder="Công ty / tổ chức" maxLength={200} value={x.organization ?? ''} onChange={(ev) => edit((d) => { d.experience[i].organization = ev.target.value; })} />
                  <ScInput aria-label="Thời gian" placeholder="Thời gian" maxLength={60} value={x.period ?? ''} onChange={(ev) => edit((d) => { d.experience[i].period = ev.target.value; })} />
                </div>
                <ScTextarea
                  aria-label="Công việc chính" rows={3} placeholder="Công việc chính, mỗi dòng một ý (tối đa 8)"
                  value={x.highlights.join('\n')}
                  onChange={(ev) => edit((d) => { d.experience[i].highlights = ev.target.value.split('\n').slice(0, 8).map((l) => l.slice(0, 300)); })}
                />
              </Item>
            ))}
          </Block>

          <Block icon={<BadgeCheck className="h-[18px] w-[18px]" />} title="Chứng chỉ" onAdd={draft.certifications.length < 12 ? () => edit((d) => { d.certifications.push(newCert()); }) : undefined}>
            {draft.certifications.map((c, i) => (
              <Item key={i} label={`Chứng chỉ ${i + 1}`} onRemove={() => edit((d) => { d.certifications.splice(i, 1); })}>
                <ScInput aria-label="Tên chứng chỉ" placeholder="Tên chứng chỉ *" maxLength={200} value={c.name} onChange={(ev) => edit((d) => { d.certifications[i].name = ev.target.value; })} />
                <div className="grid grid-cols-2 gap-2">
                  <ScInput aria-label="Nơi cấp" placeholder="Nơi cấp" maxLength={120} value={c.issuer ?? ''} onChange={(ev) => edit((d) => { d.certifications[i].issuer = ev.target.value; })} />
                  <ScInput aria-label="Năm" placeholder="Năm" maxLength={20} value={c.year ?? ''} onChange={(ev) => edit((d) => { d.certifications[i].year = ev.target.value; })} />
                </div>
              </Item>
            ))}
          </Block>

          {invalid && dirty && <p className="text-[13px] text-sc-danger-text" role="alert">{invalid}</p>}
          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-sc-line pt-4">
            {r.ai && (
              <ScButton variant="outline" leftIcon={<RotateCcw className="h-4 w-4" />} disabled={save.isPending}
                onClick={() => { setDraft(structuredClone(r.ai!)); setDirty(true); }}>
                Về bản AI đọc
              </ScButton>
            )}
            <ScButton variant="outline" disabled={save.isPending || (!dirty && !!r.saved)} onClick={() => submit(false)}>Lưu nháp</ScButton>
            <ScButton disabled={save.isPending || (!dirty && !!r.confirmedAt)} onClick={() => submit(true)}>
              {save.isPending ? 'Đang lưu…' : 'Xác nhận'}
            </ScButton>
          </div>
        </ScCard>
      </div>
    </div>
  );
}

function Block({ icon, title, onAdd, children }: { icon: ReactNode; title: string; onAdd?: () => void; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-[15px] font-bold text-sc-title"><span className="text-sc-primary">{icon}</span>{title}</h2>
        {onAdd && (
          <button type="button" onClick={onAdd} className="inline-flex items-center gap-1 text-[13px] font-semibold text-sc-primary hover:underline">
            <Plus className="h-4 w-4" aria-hidden="true" />Thêm
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

function Item({ label, onRemove, children }: { label: string; onRemove: () => void; children: ReactNode }) {
  return (
    <div className="space-y-2 rounded-xl border border-sc-line p-3">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-semibold uppercase tracking-wide text-sc-muted">{label}</span>
        <button type="button" onClick={onRemove} aria-label={`Xoá ${label}`} className="rounded p-1 text-sc-muted hover:bg-sc-danger-border hover:text-sc-danger-text">
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {children}
    </div>
  );
}

function AiReading({ d }: { d: ReviewedCv }) {
  const line = (...parts: (string | null)[]) => parts.filter(Boolean).join(' · ');
  const none = <p className="text-[13px] text-sc-muted">Không đọc được mục nào.</p>;
  return (
    <div className="space-y-4 text-[14px]">
      <div>
        <p className="mb-1 font-semibold text-sc-ink">Học vấn</p>
        {d.education.length ? <ul className="space-y-1">{d.education.map((e, i) => <li key={i}>{line(e.school, e.degree, e.period, e.gpa && `GPA ${e.gpa}`)}</li>)}</ul> : none}
      </div>
      <div>
        <p className="mb-1 font-semibold text-sc-ink">Kinh nghiệm</p>
        {d.experience.length ? <ul className="space-y-1">{d.experience.map((x, i) => <li key={i}>{line(x.role, x.organization, x.period)}</li>)}</ul> : none}
      </div>
      <div>
        <p className="mb-1 font-semibold text-sc-ink">Chứng chỉ</p>
        {d.certifications.length ? <ul className="space-y-1">{d.certifications.map((c, i) => <li key={i}>{line(c.name, c.issuer, c.year)}</li>)}</ul> : none}
      </div>
    </div>
  );
}
