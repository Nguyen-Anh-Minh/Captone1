'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Award, Briefcase, FolderGit2, GraduationCap, Plus, Target, Trash2, UserRound, Wrench, X } from 'lucide-react';
import { useToast } from '@/components/feedback/toast';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScField, ScInput, ScSelect, ScTextarea } from '@/components/sc/field';
import { SECTORS } from '@/config/sectors';
import { groupThousands, onlyDigits } from '@/utils/format';
import { useOnbCatalog, useOnbSave, type OnbMe } from '../api/onboarding-api';
import {
  CAREER_LEVEL_LABEL, EMPLOYMENT_TYPE_LABEL, profileBody, reviewProblem,
  type CareerLevel, type EmploymentType, type ProfileDraft, type ReviewSections,
} from '../utils/review';

export interface ReviewSeed {
  me: OnbMe | undefined;
  profile: ProfileDraft;
  sections: ReviewSections | null;
  /** cv-review target; null in manual mode (no CV): education / experience / certifications are then not shown. */
  review: { cvVersionId: string; rowVersion: number } | null;
  projects: { name: string; technologies: string[] }[];
  cvSkills: { id: number; name: string }[];
  ownSkills: { id: number; name: string }[];
  cv: { cvId: string; versionId: string } | null;
}

/** Review form after the scan (or the manual profile): everything read from the CV, editable, plus job preferences. */
export function CvReviewForm({ seed }: { seed: ReviewSeed }) {
  const router = useRouter();
  const toast = useToast();
  const save = useOnbSave();
  const catalog = useOnbCatalog(true);
  const [p, setP] = useState<ProfileDraft>(seed.profile);
  const [s, setS] = useState<ReviewSections>(seed.sections ?? { education: [], experience: [], certifications: [] });
  const owned = useMemo(() => new Set(seed.ownSkills.map((k) => k.id)), [seed.ownSkills]);
  const [keepCv, setKeepCv] = useState<Set<number>>(() => new Set(seed.cvSkills.filter((k) => !owned.has(k.id)).map((k) => k.id)));
  const [added, setAdded] = useState<{ id: number; name: string }[]>([]);
  const [skillText, setSkillText] = useState('');

  const set = <K extends keyof ProfileDraft>(k: K, v: ProfileDraft[K]) => setP((d) => ({ ...d, [k]: v }));
  const edit = (fn: (d: ReviewSections) => void) => setS((d) => { const n = structuredClone(d); fn(n); return n; });

  function addSkill() {
    const name = skillText.trim().toLowerCase();
    if (!name) return;
    const hit = (catalog.data ?? []).find((k) => k.canonicalName.toLowerCase() === name);
    if (!hit) { toast('Chọn một kỹ năng có trong danh sách gợi ý.', 'danger'); return; }
    if (owned.has(hit.id) || keepCv.has(hit.id) || added.some((k) => k.id === hit.id)) { setSkillText(''); return; }
    setAdded((a) => [...a, { id: hit.id, name: hit.canonicalName }]);
    setSkillText('');
  }

  function submit(finish: boolean) {
    const problem = reviewProblem(p, s, finish);
    if (problem) { toast(problem, 'danger'); return; }
    const cvSkillIds = [...keepCv];
    save.mutate({
      profile: profileBody(p),
      review: seed.review ? { ...seed.review, data: s } : null,
      applyCv: seed.cv ? { ...seed.cv, skillIds: cvSkillIds } : null,
      addSkills: added.map((k) => k.id),
      confirm: finish,
    }, {
      onSuccess: () => {
        toast(finish ? 'Đã hoàn thành hồ sơ.' : 'Đã lưu bản tạm.', 'success');
        if (finish) router.push('/student/profile');
      },
      onError: (e) => toast(e.message || 'Chưa lưu được, hãy thử lại.', 'danger'),
    });
  }

  return (
    <div className="space-y-5">
      <Section icon={<UserRound />} title="Thông tin cá nhân" hint="Họ tên, email và số điện thoại lấy từ tài khoản của bạn.">
        <div className="grid gap-4 sm:grid-cols-3">
          <ScField label="Họ và tên"><ScInput value={seed.me?.fullName ?? ''} readOnly disabled /></ScField>
          <ScField label="Email"><ScInput value={seed.me?.email ?? ''} readOnly disabled /></ScField>
          <ScField label="Số điện thoại"><ScInput value={seed.me?.phone ?? ''} placeholder="Chưa có" readOnly disabled /></ScField>
        </div>
        <ScField label="Chức danh / vị trí mong muốn *" htmlFor="onb-headline">
          <ScInput id="onb-headline" maxLength={200} placeholder="VD: Frontend Developer Intern" value={p.headline} onChange={(e) => set('headline', e.target.value)} />
        </ScField>
        <ScField label="Giới thiệu bản thân" htmlFor="onb-summary">
          <ScTextarea id="onb-summary" rows={3} maxLength={4000} value={p.summary} onChange={(e) => set('summary', e.target.value)} />
        </ScField>
      </Section>

      {seed.review && (
        <>
          <Section icon={<GraduationCap />} title="Học vấn" onAdd={() => edit((d) => { d.education.push({ school: '', degree: null, period: null, gpa: null }); })}>
            {s.education.length === 0 && <Empty />}
            {s.education.map((e, i) => (
              <Row key={i} onRemove={() => edit((d) => { d.education.splice(i, 1); })}>
                <ScInput placeholder="Trường *" value={e.school} onChange={(v) => edit((d) => { d.education[i].school = v.target.value; })} />
                <ScInput placeholder="Ngành / bằng cấp" value={e.degree ?? ''} onChange={(v) => edit((d) => { d.education[i].degree = v.target.value || null; })} />
                <ScInput placeholder="Thời gian" value={e.period ?? ''} onChange={(v) => edit((d) => { d.education[i].period = v.target.value || null; })} />
                <ScInput placeholder="GPA" value={e.gpa ?? ''} onChange={(v) => edit((d) => { d.education[i].gpa = v.target.value || null; })} />
              </Row>
            ))}
          </Section>

          <Section icon={<Briefcase />} title="Kinh nghiệm" onAdd={() => edit((d) => { d.experience.push({ role: '', organization: null, period: null, highlights: [] }); })}>
            {s.experience.length === 0 && <Empty />}
            {s.experience.map((x, i) => (
              <Row key={i} onRemove={() => edit((d) => { d.experience.splice(i, 1); })}>
                <ScInput placeholder="Vị trí *" value={x.role} onChange={(v) => edit((d) => { d.experience[i].role = v.target.value; })} />
                <ScInput placeholder="Công ty / tổ chức" value={x.organization ?? ''} onChange={(v) => edit((d) => { d.experience[i].organization = v.target.value || null; })} />
                <ScInput placeholder="Thời gian" value={x.period ?? ''} onChange={(v) => edit((d) => { d.experience[i].period = v.target.value || null; })} />
                <ScTextarea className="sm:col-span-4" rows={2} placeholder="Mô tả công việc (mỗi dòng một ý)" value={x.highlights.join('\n')}
                  onChange={(v) => edit((d) => { d.experience[i].highlights = v.target.value.split('\n'); })} />
              </Row>
            ))}
          </Section>

          {seed.projects.length > 0 && (
            <Section icon={<FolderGit2 />} title="Dự án" hint="Đọc từ CV; muốn sửa, hãy cập nhật CV rồi tải lại.">
              <ul className="space-y-2">
                {seed.projects.map((pr, i) => (
                  <li key={i} className="rounded-[8px] border border-sc-line px-3 py-2 text-[14px]">
                    <span className="font-semibold text-sc-ink">{pr.name}</span>
                    {pr.technologies.length > 0 && <span className="text-sc-muted"> · {pr.technologies.join(', ')}</span>}
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <Section icon={<Award />} title="Chứng chỉ" onAdd={() => edit((d) => { d.certifications.push({ name: '', issuer: null, year: null }); })}>
            {s.certifications.length === 0 && <Empty />}
            {s.certifications.map((c, i) => (
              <Row key={i} onRemove={() => edit((d) => { d.certifications.splice(i, 1); })}>
                <ScInput placeholder="Tên chứng chỉ *" value={c.name} onChange={(v) => edit((d) => { d.certifications[i].name = v.target.value; })} />
                <ScInput placeholder="Đơn vị cấp" value={c.issuer ?? ''} onChange={(v) => edit((d) => { d.certifications[i].issuer = v.target.value || null; })} />
                <ScInput placeholder="Năm" value={c.year ?? ''} onChange={(v) => edit((d) => { d.certifications[i].year = v.target.value || null; })} />
              </Row>
            ))}
          </Section>
        </>
      )}

      <Section icon={<Wrench />} title="Kỹ năng" hint={seed.cv ? 'Kỹ năng tìm thấy trong CV đã được chọn sẵn; bấm để bỏ chọn.' : 'Thêm kỹ năng từ danh sách gợi ý.'}>
        <div className="flex flex-wrap gap-2">
          {seed.ownSkills.map((k) => <Chip key={`o${k.id}`} on>{k.name}</Chip>)}
          {seed.cvSkills.filter((k) => !owned.has(k.id)).map((k) => (
            <Chip key={`c${k.id}`} on={keepCv.has(k.id)} onClick={() => setKeepCv((set0) => {
              const n = new Set(set0); if (n.has(k.id)) n.delete(k.id); else n.add(k.id); return n;
            })}>{k.name}</Chip>
          ))}
          {added.map((k) => <Chip key={`a${k.id}`} on onRemove={() => setAdded((a) => a.filter((x) => x.id !== k.id))}>{k.name}</Chip>)}
        </div>
        <div className="flex gap-2">
          <ScInput list="onb-skill-list" placeholder="Nhập để tìm kỹ năng, VD: React" value={skillText}
            onChange={(e) => setSkillText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSkill(); } }} />
          <ScButton type="button" variant="outline" onClick={addSkill} leftIcon={<Plus className="h-4 w-4" />}>Thêm</ScButton>
          <datalist id="onb-skill-list">{(catalog.data ?? []).map((k) => <option key={k.id} value={k.canonicalName} />)}</datalist>
        </div>
      </Section>

      <Section icon={<Target />} title="Mong muốn công việc" hint="Dùng để lọc và gợi ý việc làm; không ảnh hưởng điểm phù hợp.">
        <div className="grid gap-4 sm:grid-cols-2">
          <ScField label="Ngành nghề *" htmlFor="onb-field">
            <ScSelect id="onb-field" value={p.field} onChange={(e) => set('field', e.target.value)}>
              <option value="">Chọn ngành</option>
              {SECTORS.map((x) => <option key={x} value={x}>{x}</option>)}
              {p.field && !(SECTORS as readonly string[]).includes(p.field) && <option value={p.field}>{p.field}</option>}
            </ScSelect>
          </ScField>
          <ScField label="Nơi làm việc" htmlFor="onb-location">
            <ScInput id="onb-location" maxLength={120} placeholder="VD: Đà Nẵng" value={p.location} onChange={(e) => set('location', e.target.value)} />
          </ScField>
          <ScField label="Lương mong muốn từ (VND/tháng)" htmlFor="onb-smin">
            <ScInput id="onb-smin" inputMode="numeric" placeholder="VD: 8.000.000" value={groupThousands(p.salaryMin)} onChange={(e) => set('salaryMin', onlyDigits(e.target.value).slice(0, 10))} />
          </ScField>
          <ScField label="Đến (VND/tháng)" htmlFor="onb-smax">
            <ScInput id="onb-smax" inputMode="numeric" placeholder="VD: 12.000.000" value={groupThousands(p.salaryMax)} onChange={(e) => set('salaryMax', onlyDigits(e.target.value).slice(0, 10))} />
          </ScField>
          <ScField label="Loại công việc" htmlFor="onb-type">
            <ScSelect id="onb-type" value={p.employmentType} onChange={(e) => set('employmentType', e.target.value as EmploymentType | '')}>
              <option value="">Chưa chọn</option>
              {Object.entries(EMPLOYMENT_TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </ScSelect>
          </ScField>
          <ScField label="Cấp bậc" htmlFor="onb-level">
            <ScSelect id="onb-level" value={p.careerLevel} onChange={(e) => set('careerLevel', e.target.value as CareerLevel | '')}>
              <option value="">Chưa chọn</option>
              {Object.entries(CAREER_LEVEL_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </ScSelect>
          </ScField>
        </div>
      </Section>

      <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap justify-end gap-3 border-t border-sc-line bg-sc-page/95 px-1 py-3 backdrop-blur">
        <ScButton type="button" variant="outline" disabled={save.isPending} onClick={() => submit(false)}>Lưu bản tạm</ScButton>
        <ScButton type="button" disabled={save.isPending} onClick={() => submit(true)}>{save.isPending ? 'Đang lưu…' : 'Hoàn thành hồ sơ'}</ScButton>
      </div>
    </div>
  );
}

function Section({ icon, title, hint, onAdd, children }: { icon: ReactNode; title: string; hint?: string; onAdd?: () => void; children: ReactNode }) {
  return (
    <ScCard className="space-y-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 text-sc-primary [&>svg]:h-5 [&>svg]:w-5" aria-hidden="true">{icon}</span>
          <div>
            <h2 className="text-[16px] font-bold text-sc-ink">{title}</h2>
            {hint && <p className="text-xs text-sc-muted">{hint}</p>}
          </div>
        </div>
        {onAdd && <ScButton type="button" variant="outline" onClick={onAdd} leftIcon={<Plus className="h-4 w-4" />}>Thêm</ScButton>}
      </div>
      {children}
    </ScCard>
  );
}

function Row({ children, onRemove }: { children: ReactNode; onRemove: () => void }) {
  return (
    <div className="flex items-start gap-2 rounded-[8px] border border-sc-line p-3">
      <div className="grid flex-1 gap-2 sm:grid-cols-4">{children}</div>
      <button type="button" onClick={onRemove} aria-label="Xoá mục" className="rounded p-1.5 text-sc-muted hover:bg-sc-error-bg hover:text-sc-danger-text"><Trash2 className="h-4 w-4" /></button>
    </div>
  );
}

const Empty = () => <p className="text-[13px] text-sc-muted">Không đọc được mục này trong CV. Bấm “Thêm” để tự nhập.</p>;

function Chip({ on, children, onClick, onRemove }: { on: boolean; children: ReactNode; onClick?: () => void; onRemove?: () => void }) {
  const cls = `inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[13px] ${on ? 'border-sc-primary bg-sc-surface text-sc-primary' : 'border-sc-line text-sc-muted line-through'}`;
  if (onClick) return <button type="button" aria-pressed={on} className={cls} onClick={onClick}>{children}</button>;
  return (
    <span className={cls}>{children}{onRemove && <button type="button" aria-label="Bỏ kỹ năng" onClick={onRemove}><X className="h-3.5 w-3.5" /></button>}</span>
  );
}
