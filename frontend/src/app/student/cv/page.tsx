'use client';

import { useRef, useState } from 'react';
import {
  Download,
  FileText,
  Globe2,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useToast } from '@/components/feedback/toast';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScChip } from '@/components/sc/chip';
import { ScFab } from '@/components/sc/fab';
import { ScField, ScInput, ScSelect } from '@/components/sc/field';
import { ScLabeledProgress } from '@/components/sc/progress';

/**
 * FE-1 — CV Management theo UI Design Document v1.2, mục 2.1.10:
 * 1. Chào "Xin chào," + mô tả  2. Progress "Mức hoàn thiện hồ sơ" 88%
 * 3. "Mong muốn công việc": Vị trí công việc / Cấp bậc / Địa điểm / Mức lương + Lưu
 * 4. "Kỹ năng": chip đa chọn x13 (Windows, Linux, Networking, Docker, SQL…)
 * 5. "CV đã tải lên": dropzone "Bấm để tải CV (PDF, DOCX)" + dòng file
 * 6. Minh hoạ trang trí  7. Floating button Trợ lý AI.
 * Lưu tạm phía client + toast (API hồ sơ thuộc sprint sau); upload CV dùng flow demo.
 */

const DESIRED_POSITIONS = ['IT Support', 'Data Analyst Intern', 'Frontend Developer Intern', 'Software Tester', 'Business Analyst'];
const LEVELS = ['Thực tập sinh', 'Fresher', 'Junior', 'Trung cấp'];
const LOCATIONS = ['Đà Nẵng', 'Hà Nội', 'Hồ Chí Minh', 'Bình Dương', 'Remote'];

const ALL_SKILLS = [
  'Windows', 'Linux', 'Networking', 'Docker', 'SQL', 'Python',
  'Java', 'JavaScript', 'React', 'Git', 'AWS', 'Office', 'Tiếng Anh giao tiếp',
];

const INITIAL_SELECTED = ['Windows', 'Linux', 'Networking', 'SQL', 'Python'];

interface CvFileItem {
  id: string;
  name: string;
  size: string;
  uploadedAt: string;
}

export default function StudentCvPage() {
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Mong muốn công việc
  const [position, setPosition] = useState(DESIRED_POSITIONS[0]);
  const [level, setLevel] = useState(LEVELS[0]);
  const [cvLocation, setCvLocation] = useState(LOCATIONS[0]);
  const [salaryMin, setSalaryMin] = useState('5');
  const [salaryMax, setSalaryMax] = useState('10');

  // Kỹ năng (chip đa chọn)
  const [skills, setSkills] = useState<string[]>(INITIAL_SELECTED);

  // CV đã tải lên — dữ liệu mẫu theo design (mục 2.1.10.14)
  const [cvFiles, setCvFiles] = useState<CvFileItem[]>([
    { id: 'cv-1', name: 'CV_Nguyen_Ngan_Thi.pdf', size: '1.2 MB', uploadedAt: '20/10/2026' },
  ]);

  const completion = 88;

  function toggleSkill(skill: string) {
    setSkills((prev) => (prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]));
  }

  function saveDesiredJob() {
    toast('Đã lưu "Mong muốn công việc" thành công!', 'success');
  }

  function pickFile() {
    fileInputRef.current?.click();
  }

  function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const accepted = files.filter((f) => /\.(pdf|docx?)$/i.test(f.name));
    if (accepted.length === 0) {
      toast('Chỉ nhận tệp PDF hoặc DOCX.', 'danger');
      return;
    }

    setCvFiles((prev) => [
      ...accepted.map((f, i) => ({
        id: `cv-${Date.now()}-${i}`,
        name: f.name,
        size: `${Math.max(0.1, f.size / 1024 / 1024).toFixed(1)} MB`,
        uploadedAt: new Date().toLocaleDateString('vi-VN'),
      })),
      ...prev,
    ]);
    toast(`Đã tải lên ${accepted.length} CV. Hệ thống sẽ phân tích trong ít phút.`, 'success');
    e.target.value = '';
  }

  function removeCv(id: string) {
    setCvFiles((prev) => prev.filter((f) => f.id !== id));
    toast('Đã xoá CV khỏi hồ sơ.', 'success');
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* 1. Lời chào (mục 2.1.10.1–2) */}
      <div>
        <h1 className="text-2xl font-extrabold text-sc-ink">Xin chào,</h1>
        <p className="mt-1 text-sm text-sc-muted">
          Hoàn thiện hồ sơ để hệ thống gợi ý việc làm và phân tích kỹ năng chính xác hơn.
        </p>
      </div>

      {/* 2. Mức hoàn thiện hồ sơ (mục 2.1.10.3) */}
      <ScCard className="mt-5 p-5">
        <ScLabeledProgress label="Mức hoàn thiện hồ sơ" value={completion} />
      </ScCard>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
        {/* Cột trái */}
        <div className="space-y-6">
          {/* 3. Mong muốn công việc (mục 2.1.10.4–9) */}
          <ScCard className="p-5 sm:p-6">
            <h2 className="text-base font-bold text-sc-ink">Mong muốn công việc</h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <ScField label="Vị trí công việc" htmlFor="desired-position">
                <ScSelect id="desired-position" value={position} onChange={(e) => setPosition(e.target.value)}>
                  {DESIRED_POSITIONS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </ScSelect>
              </ScField>
              <ScField label="Cấp bậc" htmlFor="desired-level">
                <ScSelect id="desired-level" value={level} onChange={(e) => setLevel(e.target.value)}>
                  {LEVELS.map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </ScSelect>
              </ScField>
              <ScField label="Địa điểm" htmlFor="desired-location">
                <ScSelect id="desired-location" value={cvLocation} onChange={(e) => setCvLocation(e.target.value)}>
                  {LOCATIONS.map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </ScSelect>
              </ScField>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <ScField label="Mức lương mong muốn từ (triệu VNĐ)" htmlFor="salary-min">
                <ScInput
                  id="salary-min"
                  type="number"
                  min={0}
                  value={salaryMin}
                  onChange={(e) => setSalaryMin(e.target.value)}
                />
              </ScField>
              <ScField label="Đến (triệu VNĐ)" htmlFor="salary-max">
                <ScInput
                  id="salary-max"
                  type="number"
                  min={0}
                  value={salaryMax}
                  onChange={(e) => setSalaryMax(e.target.value)}
                />
              </ScField>
            </div>

            <div className="mt-5">
              <ScButton variant="primary" onClick={saveDesiredJob}>
                Lưu
              </ScButton>
            </div>
          </ScCard>

          {/* 4. Kỹ năng (mục 2.1.10.10–11): chip đa chọn x13 */}
          <ScCard className="p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-sc-ink">Kỹ năng</h2>
              <span className="text-xs text-sc-muted">Đã chọn {skills.length}/{ALL_SKILLS.length}</span>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {ALL_SKILLS.map((s) => (
                <ScChip key={s} label={s} selected={skills.includes(s)} showCheck onSelect={() => toggleSkill(s)} />
              ))}
            </div>
          </ScCard>

          {/* 5. CV đã tải lên (mục 2.1.10.12–14) */}
          <ScCard className="p-5 sm:p-6">
            <h2 className="text-base font-bold text-sc-ink">CV đã tải lên</h2>

            {/* Dropzone */}
            <button
              type="button"
              onClick={pickFile}
              className="mt-4 flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-[8px] border-2 border-dashed border-sc-line bg-[#FAFBFF] px-4 py-8 text-center transition-colors hover:border-sc-primary hover:bg-sc-surface/20"
            >
              <UploadCloud className="h-8 w-8 text-sc-primary" strokeWidth={1.6} />
              <span className="text-sm font-semibold text-sc-ink">Bấm để tải CV (PDF, DOCX)</span>
              <span className="text-xs text-sc-muted">Tệp tối đa 10MB — hệ thống sẽ tự phân tích kỹ năng</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx"
              multiple
              className="hidden"
              onChange={handleFiles}
            />

            {/* Danh sách file */}
            <ul className="mt-4 space-y-2.5">
              {cvFiles.map((f) => (
                <li
                  key={f.id}
                  className="flex items-center justify-between gap-3 rounded-[8px] border border-sc-line bg-white px-4 py-3"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-sc-error-bg text-sc-danger-text">
                      <FileText className="h-4.5 w-4.5 h-[18px] w-[18px]" strokeWidth={1.7} />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-sc-ink">{f.name}</span>
                      <span className="block text-xs text-sc-muted">
                        {f.size} · Đã tải {f.uploadedAt}
                      </span>
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toast(`Đang mở ${f.name}…`, 'success')}
                      aria-label={`Xem ${f.name}`}
                      title="Xem CV"
                      className="cursor-pointer rounded-[4px] border border-sc-line p-2 text-sc-muted transition-colors hover:border-sc-primary hover:text-sc-primary"
                    >
                      <Download className="h-4 w-4" strokeWidth={1.7} />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeCv(f.id)}
                      aria-label={`Xoá ${f.name}`}
                      title="Xoá CV"
                      className="cursor-pointer rounded-[4px] border border-sc-line p-2 text-sc-muted transition-colors hover:border-sc-danger-text hover:text-sc-danger-text"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.7} />
                    </button>
                  </span>
                </li>
              ))}
              {cvFiles.length === 0 && (
                <li className="rounded-[8px] border border-dashed border-sc-line px-4 py-6 text-center text-xs text-sc-muted">
                  Chưa có CV nào — tải lên CV đầu tiên của bạn nhé.
                </li>
              )}
            </ul>
          </ScCard>
        </div>

        {/* Cột phải: minh hoạ (mục 2.1.10.15) */}
        <aside className="space-y-4 lg:sticky lg:top-36 lg:self-start">
          <ScCard className="flex flex-col items-center gap-4 p-6 text-center">
            <svg viewBox="0 0 200 120" className="w-full max-w-[240px]" aria-hidden="true">
              {/* world map cách điệu */}
              <ellipse cx="100" cy="62" rx="88" ry="50" fill="#D0E7FF" opacity="0.5" />
              <path d="M40 45 q10 -12 24 -6 q14 -4 18 8 q-6 12 -20 10 q-16 4 -22 -12Z" fill="#FFFFFF" />
              <path d="M120 35 q16 -6 26 4 q10 8 2 20 q-14 8 -26 0 q-10 -12 -2 -24Z" fill="#FFFFFF" />
              <path d="M78 78 q12 -6 22 2 q8 10 -4 16 q-14 4 -20 -6 q-4 -8 2 -12Z" fill="#FFFFFF" />
              <circle cx="58" cy="38" r="4" fill="#153178" />
              <circle cx="140" cy="46" r="4" fill="#153178" />
              <circle cx="96" cy="88" r="4" fill="#153178" />
              <path d="M58 38 Q96 60 140 46" stroke="#153178" strokeWidth="1.5" strokeDasharray="4 3" fill="none" />
              <path d="M140 46 Q120 80 96 88" stroke="#153178" strokeWidth="1.5" strokeDasharray="4 3" fill="none" />
            </svg>
            <h3 className="text-sm font-bold text-sc-ink">Hồ sơ mạnh, cơ hội rộng</h3>
            <p className="text-xs leading-relaxed text-sc-muted">
              Ứng viên có hồ sơ trên 80% được nhà tuyển dụng xem sớm hơn 2 lần. Tiếp tục bổ sung kỹ năng và CV để tăng cơ hội nhé!
            </p>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sc-primary">
              <Globe2 className="h-4 w-4" strokeWidth={1.7} />
              Kết nối 1.200+ nhà tuyển dụng
            </span>
          </ScCard>
        </aside>
      </div>

      <ScFab />
    </div>
  );
}
