'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CalendarPlus,
  GraduationCap,
  MapPin,
  Phone,
  Mail,
} from 'lucide-react';
import { useToast } from '@/components/feedback/toast';
import { ScBadge, ScMatchBadge, ScStatusBadge, type ApplicationStatus } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScChip } from '@/components/sc/chip';
import { ScField, ScInput, ScTextarea } from '@/components/sc/field';

/**
 * FE-1 — Applicant Detail theo UI Design Document v1.2, mục 2.1.18:
 * 1-5. Avatar + tên + badge trạng thái + thông tin ngành/trường/địa điểm + liên hệ
 * 6-8. "Tóm tắt hồ sơ": Kinh nghiệm, Chứng chỉ (bullet list)
 * 9. Nút "Xem CV" / "Tải CV"  10. Textarea "Ghi chú"
 * 11-21. "Đặt lịch phỏng vấn": ngày, slot 9:00/14:00/15:30, Trực tiếp/Online,
 *        Địa điểm, "Thêm vào Google Calendar", "Gửi lời mời phỏng vấn",
 *        danger "Từ chối ứng viên"
 * 22-24. "Ứng viên khác cho vị trí này" (2 người + badge %).
 * Dữ liệu minh hoạ — chi tiết theo id để thấy khác biệt giữa ứng viên.
 */

interface CandidateDetail {
  id: string;
  name: string;
  status: ApplicationStatus;
  major: string;
  university: string;
  location: string;
  email: string;
  phone: string;
  match: number;
  experience: string[];
  certificates: string[];
  skills: string[];
}

const CANDIDATES: Record<string, CandidateDetail> = {
  'nguyen-van-a': {
    id: 'nguyen-van-a',
    name: 'Nguyễn Văn A',
    status: 'UNDER_REVIEW',
    major: 'Mạng máy tính',
    university: 'Đại học Duy Tân',
    location: 'Đà Nẵng',
    email: 'nguyenvana@example.com',
    phone: '0901 234 567',
    match: 100,
    experience: [
      'Thực tập sinh IT Support tại Trung tâm Dịch vụ số (6/2025 – 8/2025): hỗ trợ 120+ máy trạm, lắp đặt và bảo trì hệ thống mạng nội bộ.',
      'Trưởng nhóm dự án tốt nghiệp môn học: xây dựng hệ thống giám sát thiết bị bằng Zabbix.',
    ],
    certificates: [
      'CCNA — Cisco Certified Network Associate (2025)',
      'TOEIC 750 (2024)',
    ],
    skills: ['Windows', 'Linux', 'Networking', 'SQL', 'Docker'],
  },
  'tran-thi-b': {
    id: 'tran-thi-b',
    name: 'Trần Thị B',
    status: 'INTERVIEW',
    major: 'Hệ thống thông tin',
    university: 'Đại học Kinh tế Đà Nẵng',
    location: 'Đà Nẵng',
    email: 'tranthib@example.com',
    phone: '0912 345 678',
    match: 92,
    experience: [
      'Data Analyst Intern tại Công ty Thương mại XYZ (2025): làm báo cáo bán hàng hàng tuần bằng Power BI.',
      'Trợ lý nghiên cứu tại trường: xử lý dữ liệu khảo sát bằng Python (Pandas).',
    ],
    certificates: [
      'Microsoft PL-300: Power BI Data Analyst Associate (2025)',
      'Google Data Analytics Certificate (2024)',
    ],
    skills: ['SQL', 'Python', 'Excel', 'Power BI'],
  },
};

const OTHERS = [
  { id: 'le-van-c', name: 'Lê Văn C', match: 76 },
  { id: 'pham-minh-d', name: 'Phạm Minh D', match: 61 },
];

const TIME_SLOTS = ['9:00', '14:00', '15:30'];

export default function ApplicantDetailPage({ params }: { params: { id: string } }) {
  const toast = useToast();
  const candidate = CANDIDATES[params.id] ?? CANDIDATES['nguyen-van-a'];

  const [status, setStatus] = useState<ApplicationStatus>(candidate.status);
  const [note, setNote] = useState('');
  const [interviewDate, setInterviewDate] = useState('');
  const [slot, setSlot] = useState<string | null>(null);
  const [mode, setMode] = useState<'IN_PERSON' | 'ONLINE'>('IN_PERSON');
  const [place, setPlace] = useState('');
  const [addToCalendar, setAddToCalendar] = useState(true);

  function sendInvite() {
    if (!interviewDate || !slot) {
      toast('Vui lòng chọn ngày và khung giờ phỏng vấn.', 'danger');
      return;
    }
    setStatus('INTERVIEW');
    toast(`Đã gửi lời mời phỏng vấn ${interviewDate.split('-').reverse().join('/')} lúc ${slot} tới ${candidate.name}.`, 'success');
  }

  function reject() {
    setStatus('REJECTED');
    toast(`Đã từ chối hồ sơ của ${candidate.name}.`, 'danger');
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link
        href="/employer/applicants"
        className="inline-flex items-center gap-1.5 text-[13px] text-sc-muted transition-colors hover:text-sc-primary"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Quay lại danh sách ứng viên
      </Link>

      <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_300px]">
        {/* Cột trái */}
        <div className="space-y-6">
          {/* Đầu trang hồ sơ (mục 2.1.18.1–5) */}
          <ScCard className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-4">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-sc-primary text-xl font-extrabold text-white">
                {candidate.name.split(' ').pop()?.[0] ?? 'A'}
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-xl font-extrabold text-sc-ink sm:text-2xl">{candidate.name}</h1>
                  <ScStatusBadge status={status} />
                  <ScMatchBadge score={candidate.match} suffix="phù hợp" />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-sc-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <GraduationCap className="h-4 w-4" strokeWidth={1.7} />
                    {candidate.major} — {candidate.university}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4" strokeWidth={1.7} />
                    {candidate.location}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-4 w-4" strokeWidth={1.7} />
                    {candidate.phone}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="h-4 w-4" strokeWidth={1.7} />
                    {candidate.email}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {candidate.skills.map((s) => (
                <ScChip key={s} label={s} selected />
              ))}
            </div>
          </ScCard>

          {/* Tóm tắt hồ sơ (mục 2.1.18.6–8) */}
          <ScCard className="p-5 sm:p-6">
            <h2 className="text-base font-bold text-sc-ink">Tóm tắt hồ sơ</h2>

            <h3 className="mt-4 text-sm font-bold text-sc-primary">Kinh nghiệm</h3>
            <ul className="mt-2 space-y-2">
              {candidate.experience.map((e, i) => (
                <li key={i} className="flex items-start gap-2 text-sm leading-relaxed text-sc-ink">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sc-primary" />
                  <span>{e}</span>
                </li>
              ))}
            </ul>

            <h3 className="mt-5 text-sm font-bold text-sc-primary">Chứng chỉ</h3>
            <ul className="mt-2 space-y-2">
              {candidate.certificates.map((c, i) => (
                <li key={i} className="flex items-start gap-2 text-sm leading-relaxed text-sc-ink">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sc-primary" />
                  <span>{c}</span>
                </li>
              ))}
            </ul>

            {/* Xem / Tải CV (mục 2.1.18.9) */}
            <div className="mt-5 flex gap-2.5">
              <ScButton variant="outline" onClick={() => toast('Đang mở bản xem trước CV…', 'success')}>
                Xem CV
              </ScButton>
              <ScButton variant="primary" onClick={() => toast('Đang tải CV xuống…', 'success')}>
                Tải CV
              </ScButton>
            </div>
          </ScCard>

          {/* Ghi chú nội bộ (mục 2.1.18.10) */}
          <ScCard className="p-5 sm:p-6">
            <ScField label="Ghi chú" htmlFor="employer-note" hint="Chỉ nhà tuyển dụng trong công ty của bạn xem được.">
              <ScTextarea
                id="employer-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ví dụ: ứng viên giao tiếp tốt, phù hợp team hỗ trợ khách hàng…"
              />
            </ScField>
            <ScButton variant="outline" className="mt-3" onClick={() => toast('Đã lưu ghi chú.', 'success')}>
              Lưu ghi chú
            </ScButton>
          </ScCard>

          {/* Đặt lịch phỏng vấn (mục 2.1.18.11–20) */}
          <ScCard className="p-5 sm:p-6">
            <h2 className="text-base font-bold text-sc-ink">Đặt lịch phỏng vấn</h2>

            <ScField label="Ngày phỏng vấn" htmlFor="interview-date" className="mt-4 max-w-xs">
              <ScInput
                id="interview-date"
                type="date"
                value={interviewDate}
                onChange={(e) => setInterviewDate(e.target.value)}
              />
            </ScField>

            <div className="mt-4">
              <span className="mb-2 block text-[13px] font-semibold text-sc-ink">Khung giờ</span>
              <div className="flex gap-2.5">
                {TIME_SLOTS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setSlot(t)}
                    aria-pressed={slot === t}
                    className={`cursor-pointer rounded-[4px] border px-5 py-2 text-sm font-semibold transition-colors ${
                      slot === t
                        ? 'border-sc-primary bg-sc-primary text-white'
                        : 'border-sc-line bg-white text-sc-ink hover:border-sc-primary hover:text-sc-primary'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-6">
              {(
                [
                  { key: 'IN_PERSON', label: 'Trực tiếp' },
                  { key: 'ONLINE', label: 'Online' },
                ] as const
              ).map((m) => (
                <label key={m.key} className="inline-flex cursor-pointer items-center gap-2 text-sm text-sc-ink">
                  <input
                    type="radio"
                    name="interview-mode"
                    checked={mode === m.key}
                    onChange={() => setMode(m.key)}
                    className="h-4 w-4 accent-sc-primary"
                  />
                  {m.label}
                </label>
              ))}
            </div>

            <ScField label="Địa điểm" htmlFor="interview-place" className="mt-4 max-w-md">
              <ScInput
                id="interview-place"
                type="text"
                value={place}
                onChange={(e) => setPlace(e.target.value)}
                placeholder={mode === 'IN_PERSON' ? 'Ví dụ: Văn phòng Đà Nẵng, tầng 5' : 'Ví dụ: Google Meet / Zoom link'}
              />
            </ScField>

            <label className="mt-4 inline-flex cursor-pointer items-center gap-2 text-sm text-sc-ink">
              <input
                type="checkbox"
                checked={addToCalendar}
                onChange={(e) => setAddToCalendar(e.target.checked)}
                className="h-4 w-4 accent-sc-primary"
              />
              <CalendarPlus className="h-4 w-4 text-sc-muted" strokeWidth={1.7} />
              Thêm vào Google Calendar
            </label>

            <div className="mt-6 flex flex-wrap gap-2.5">
              <ScButton variant="primary" onClick={sendInvite}>
                Gửi lời mời phỏng vấn
              </ScButton>
              <ScButton variant="danger" onClick={reject}>
                Từ chối ứng viên
              </ScButton>
            </div>
          </ScCard>
        </div>

        {/* Cột phải: ứng viên khác (mục 2.1.18.22–24) */}
        <aside className="lg:sticky lg:top-36 lg:self-start">
          <ScCard className="p-5">
            <h2 className="text-sm font-bold text-sc-ink">Ứng viên khác cho vị trí này</h2>
            <ul className="mt-3 space-y-2.5">
              {OTHERS.map((o) => (
                <li key={o.id}>
                  <Link
                    href={`/employer/applicants/${o.id}`}
                    className="flex items-center justify-between gap-3 rounded-[8px] border border-sc-line px-3.5 py-3 transition-colors hover:border-sc-primary"
                  >
                    <span className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sc-surface text-xs font-extrabold text-sc-primary">
                        {o.name.split(' ').pop()?.[0]}
                      </span>
                      <span className="text-[13px] font-semibold text-sc-ink">{o.name}</span>
                    </span>
                    <ScBadge kind="match" icon={null}>{o.match}%</ScBadge>
                  </Link>
                </li>
              ))}
            </ul>
          </ScCard>
        </aside>
      </div>
    </div>
  );
}
