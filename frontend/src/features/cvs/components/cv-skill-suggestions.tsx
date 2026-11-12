'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, FileSearch, Plus, RefreshCw } from 'lucide-react';
import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScInput, ScSelect } from '@/components/sc/field';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useApplyExtractedCvSkills, useMyCvs, useCvExtractedSkills } from '../api/cvs-api';
import type { Cv, CvVersion, CvSkillExtraction } from '../types';

const LEVELS = [
  [1, '1 – Mới học'],
  [2, '2 – Cơ bản'],
  [3, '3 – Khá'],
  [4, '4 – Thành thạo'],
  [5, '5 – Chuyên sâu'],
] as const;

export function CvSkillSuggestions() {
  const cvs = useMyCvs();

  if (cvs.isPending) return <ScCard className="p-5 sm:p-6"><LoadingSkeleton rows={2} /></ScCard>;
  if (cvs.isError) return <ScCard className="p-5 sm:p-6"><ErrorState message={cvs.error.message} onRetry={() => cvs.refetch()} /></ScCard>;

  const cv = cvs.data[0];
  const latest = cv ? [...(cv.versions ?? [])].sort((a, b) => b.versionNo - a.versionNo)[0] : undefined;

  return (
    <ScCard className="p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <FileSearch className="mt-0.5 h-5 w-5 shrink-0 text-sc-primary" />
        <div>
          <h2 className="text-[18px] font-bold text-sc-primary">Kỹ năng nhận diện từ CV</h2>
          <p className="mt-1 text-xs leading-5 text-sc-muted">
            Xem dòng bằng chứng trong CV, chọn kỹ năng đúng và tự khai mức độ. Khi xác nhận, hồ sơ sẽ chỉ giữ các kỹ năng bạn chọn từ CV này.
          </p>
        </div>
      </div>

      {!cv && (
        <p className="mt-4 text-sm text-sc-muted">
          Bạn chưa tải CV lên. <Link className="font-semibold text-sc-primary hover:underline" href="/student/cv">Tải CV để nhận đề xuất</Link>.
        </p>
      )}
      {cv && !latest && <p className="mt-4 text-sm text-sc-muted">CV chưa có phiên bản tệp nào để phân tích.</p>}
      {cv && latest && latest.parseStatus === 'UPLOADED' && <p className="mt-4 text-sm text-sc-muted">Bản {latest.versionNo} đã tải lên, đang chờ AI xử lý.</p>}
      {cv && latest && latest.parseStatus === 'PARSING' && <p className="mt-4 text-sm text-sc-muted">AI đang phân tích bản {latest.versionNo}. Kỹ năng sẽ hiện tại đây khi hoàn tất.</p>}
      {cv && latest && latest.parseStatus === 'FAILED' && <p className="mt-4 text-sm text-red-700">AI chưa đọc được bản {latest.versionNo}. Hãy thử tải lại CV có văn bản đọc được.</p>}
      {cv && latest && latest.parseStatus === 'PARSED' && <ParsedSkills key={latest.id} cv={cv} version={latest} />}
    </ScCard>
  );
}

function ParsedSkills({ cv, version }: { cv: Cv; version: CvVersion }) {
  const extraction = useCvExtractedSkills(cv.id, version.id, true);
  if (extraction.isPending) return <div className="mt-4"><LoadingSkeleton rows={2} /></div>;
  if (extraction.isError) return <div className="mt-4"><ErrorState message={extraction.error.message} onRetry={() => extraction.refetch()} /></div>;
  if (extraction.data.status !== 'PARSED') {
    return <p className="mt-4 text-sm text-sc-muted">AI chưa trả kết quả phân tích cho phiên bản này. Hãy thử tải CV lên lại.</p>;
  }

  return <SkillReview key={version.id} cvId={cv.id} version={version} extraction={extraction.data} />;
}

function SkillReview({ cvId, version, extraction }: { cvId: string; version: CvVersion; extraction: CvSkillExtraction }) {
  const toast = useToast();
  const apply = useApplyExtractedCvSkills(cvId, version.id);
  const [selected, setSelected] = useState<Record<number, boolean>>({});
  const [levels, setLevels] = useState<Record<number, string>>({});
  const [years, setYears] = useState<Record<number, string>>({});
  const [confirm, setConfirm] = useState(false);
  const [applied, setApplied] = useState(false);
  const skills = extraction.skills;
  const chosen = useMemo(() => skills.filter((skill) => selected[skill.id] ?? Boolean(skill.evidence)), [skills, selected]);
  const hasMissingLevels = chosen.some((skill) => !levels[skill.id]);

  function toggle(skillId: number, checked: boolean) {
    setApplied(false);
    setSelected((current) => ({ ...current, [skillId]: checked }));
  }

  function applySkills() {
    apply.mutate(
      chosen.map((skill) => ({
        skillId: skill.id,
        proficiency: Number(levels[skill.id]),
        ...(years[skill.id]?.trim() ? { years: Number(years[skill.id]) } : {}),
      })),
      {
        onSuccess: () => {
          setApplied(true);
          setConfirm(false);
          toast(`Đã thay danh sách kỹ năng theo CV bản ${version.versionNo}.`, 'success');
        },
        onError: (error) => toast(error.message, 'danger'),
      },
    );
  }

  return (
    <div className="mt-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-sc-muted">CV bản {version.versionNo} · {skills.length} kỹ năng được nhận diện.</p>
        {applied && <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700"><Check className="h-3.5 w-3.5" /> Đã đồng bộ từ CV này</span>}
      </div>

      {skills.length === 0 ? (
        <div className="rounded-[8px] border border-dashed border-sc-line px-4 py-5 text-sm text-sc-muted">
          AI không tìm thấy kỹ năng trong CV. Nếu xác nhận kết quả rỗng, các kỹ năng cũ chưa được đối chiếu sẽ bị xóa khỏi danh sách hồ sơ.
        </div>
      ) : (
        <ul className="divide-y divide-sc-line rounded-[8px] border border-sc-line">
          {skills.map((skill) => {
            const checked = selected[skill.id] ?? Boolean(skill.evidence);
            return (
              <li key={skill.id} className="p-3 sm:p-4">
                <div className="grid gap-3 lg:grid-cols-[minmax(220px,1fr)_minmax(360px,1.4fr)] lg:items-start">
                  <div className="flex gap-2">
                    <input
                      type="checkbox"
                      aria-label={`Chọn ${skill.name} từ CV`}
                      checked={checked}
                      disabled={!skill.evidence}
                      onChange={(e) => toggle(skill.id, e.target.checked)}
                      className="mt-1 h-4 w-4 accent-[#295BFF]"
                    />
                    <div>
                      <p className="text-sm font-semibold text-sc-ink">{skill.name}</p>
                      <p className="mt-1 text-xs text-sc-muted">Dòng bằng chứng trong CV:</p>
                      <blockquote className="mt-1 border-l-2 border-sc-primary/40 pl-2 text-xs text-sc-muted">
                        {skill.evidence ? `“${skill.evidence}”` : 'Không có dòng trích dẫn. Hãy tải lại CV để phân tích bằng bộ trích xuất mới.'}
                      </blockquote>
                    </div>
                  </div>
                  {checked && (
                    <div className="grid gap-2 sm:grid-cols-[minmax(160px,1fr)_140px]">
                      <label className="text-xs font-medium text-sc-muted">
                        Mức độ của bạn
                        <ScSelect
                          value={levels[skill.id] ?? ''}
                          onChange={(e) => { setApplied(false); setLevels((current) => ({ ...current, [skill.id]: e.target.value })); }}
                          required
                        >
                          <option value="">Chọn cấp độ</option>
                          {LEVELS.map(([level, label]) => <option key={level} value={level}>{label}</option>)}
                        </ScSelect>
                      </label>
                      <label className="text-xs font-medium text-sc-muted">
                        Số năm (tùy chọn)
                        <ScInput
                          type="number"
                          min={0}
                          max={50}
                          step={0.5}
                          value={years[skill.id] ?? ''}
                          onChange={(e) => { setApplied(false); setYears((current) => ({ ...current, [skill.id]: e.target.value })); }}
                        />
                      </label>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {hasMissingLevels && <p className="text-xs text-amber-700">Hãy chọn cấp độ cho từng kỹ năng được đánh dấu trước khi xác nhận.</p>}
      <div className="flex justify-end">
        <ScButton
          variant={chosen.length === 0 ? 'outline' : 'primary'}
          disabled={hasMissingLevels || apply.isPending}
          onClick={() => setConfirm(true)}
          leftIcon={skills.length === 0 ? <RefreshCw className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
        >
          {chosen.length === 0 ? 'Xác nhận danh sách rỗng' : `Xác nhận ${chosen.length} kỹ năng`}
        </ScButton>
      </div>

      <ConfirmDialog
        open={confirm}
        title="Thay danh sách kỹ năng theo CV?"
        message={`Hồ sơ sẽ chỉ giữ ${chosen.length} kỹ năng bạn đã chọn từ CV bản ${version.versionNo}. Những kỹ năng cũ không có trong lựa chọn này, gồm dữ liệu mẫu hoặc tự khai chưa xác minh, sẽ bị xóa khỏi danh sách hiện tại.`}
        confirmLabel="Thay danh sách"
        danger
        loading={apply.isPending}
        onConfirm={applySkills}
        onCancel={() => setConfirm(false)}
      />
    </div>
  );
}
