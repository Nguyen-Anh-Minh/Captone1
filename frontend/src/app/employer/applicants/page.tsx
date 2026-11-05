'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { useToast } from '@/components/feedback/toast';
import { ScBadge, ScMatchBadge, ScStatusBadge, type ApplicationStatus } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScChip } from '@/components/sc/chip';
import { ScField, ScSelect } from '@/components/sc/field';

/**
 * FE-1 — Applicant list theo UI Design Document v1.2, mục 2.1.16:
 * 1. Tiêu đề "Các ứng viên đã tìm được"  2. Dropdown "Chọn tin"
 * 3. Thẻ ứng viên x5 (tên, kỹ năng, hồ sơ)  4. Badge % phù hợp
 * 5. Badge trạng thái "Đang xử lý"  6. Nút outline "Mời phỏng vấn" / danger "Từ chối"
 * 7. Phân trang "Xem tất cả". Bấm vào thẻ → /employer/applicants/[id].
 * Dữ liệu minh hoạ phía client.
 */

interface Candidate {
  id: string;
  name: string;
  university: string;
  major: string;
  skills: string[];
  match: number;
  status: ApplicationStatus;
}

const JOB_POSTS = ['IT Support — Đà Nẵng (2 SV)', 'Data Analyst Intern — Hà Nội (3 SV)'];

const CANDIDATES: Candidate[] = [
  {
    id: 'nguyen-van-a',
    name: 'Nguyễn Văn A',
    university: 'Đại học Duy Tân',
    major: 'Mạng máy tính',
    skills: ['Windows', 'Networking', 'SQL', 'Docker'],
    match: 100,
    status: 'UNDER_REVIEW',
  },
  {
    id: 'tran-thi-b',
    name: 'Trần Thị B',
    university: 'Đại học Kinh tế Đà Nẵng',
    major: 'Hệ thống thông tin',
    skills: ['SQL', 'Python', 'Excel', 'Power BI'],
    match: 92,
    status: 'UNDER_REVIEW',
  },
  {
    id: 'le-van-c',
    name: 'Lê Văn C',
    university: 'Đại học Bách Khoa Hà Nội',
    major: 'Khoa học máy tính',
    skills: ['Linux', 'Python', 'Git'],
    match: 76,
    status: 'INTERVIEW',
  },
  {
    id: 'pham-minh-d',
    name: 'Phạm Minh D',
    university: 'Đại học Duy Tân',
    major: 'Công nghệ phần mềm',
    skills: ['JavaScript', 'React', 'Git'],
    match: 61,
    status: 'UNDER_REVIEW',
  },
  {
    id: 'do-thi-e',
    name: 'Đỗ Thị E',
    university: 'Đại học Ngoại ngữ',
    major: 'Công nghệ thông tin (chương trình liên kết)',
    skills: ['Office', 'Tiếng Anh giao tiếp', 'SQL cơ bản'],
    match: 50,
    status: 'REJECTED',
  },
];

export default function ApplicantListPage() {
  const toast = useToast();
  const [post, setPost] = useState(JOB_POSTS[0]);
  const [statuses, setStatuses] = useState<Record<string, ApplicationStatus>>(
    Object.fromEntries(CANDIDATES.map((c) => [c.id, c.status])),
  );

  function act(id: string, name: string, next: ApplicationStatus) {
    setStatuses((prev) => ({ ...prev, [id]: next }));
    toast(
      next === 'INTERVIEW' ? `Đã gửi lời mời phỏng vấn tới ${name}.` : `Đã từ chối hồ sơ của ${name}.`,
      next === 'INTERVIEW' ? 'success' : 'danger',
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-sc-ink">Các ứng viên đã tìm được</h1>
          <p className="mt-1 text-sm text-sc-muted">
            Xếp hạng theo độ phù hợp kỹ năng với nhu cầu tuyển dụng của bạn.
          </p>
        </div>
        <ScField label="Chọn tin" htmlFor="post-select" className="w-full sm:w-80">
          <ScSelect id="post-select" value={post} onChange={(e) => setPost(e.target.value)}>
            {JOB_POSTS.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </ScSelect>
        </ScField>
      </div>

      <div className="mt-6 space-y-3.5">
        {CANDIDATES.map((c) => (
          <ScCard key={c.id} hoverable className="p-4 sm:p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
              <Link href={`/employer/applicants/${c.id}`} className="flex min-w-0 flex-1 items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sc-surface text-sm font-extrabold text-sc-primary">
                  {c.name.split(' ').pop()?.[0] ?? 'A'}
                </span>
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-sc-ink hover:text-sc-primary">{c.name}</span>
                    <ScMatchBadge score={c.match} />
                    <ScStatusBadge status={statuses[c.id]} />
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-sc-muted">
                    {c.major} · {c.university}
                  </span>
                  <span className="mt-2 flex flex-wrap gap-1.5">
                    {c.skills.map((s) => (
                      <ScChip key={s} label={s} />
                    ))}
                  </span>
                </span>
              </Link>

              <span className="flex shrink-0 items-center gap-2.5">
                <ScButton
                  variant="outline"
                  className="px-4 py-2 text-xs"
                  disabled={statuses[c.id] === 'INTERVIEW'}
                  onClick={() => act(c.id, c.name, 'INTERVIEW')}
                >
                  Mời phỏng vấn
                </ScButton>
                <ScButton
                  variant="danger"
                  className="px-4 py-2 text-xs"
                  disabled={statuses[c.id] === 'REJECTED'}
                  onClick={() => act(c.id, c.name, 'REJECTED')}
                >
                  Từ chối
                </ScButton>
                <Link
                  href={`/employer/applicants/${c.id}`}
                  aria-label={`Xem chi tiết ${c.name}`}
                  className="rounded-[4px] border border-sc-line p-2 text-sc-muted transition-colors hover:border-sc-primary hover:text-sc-primary"
                >
                  <ChevronRight className="h-4 w-4" />
                </Link>
              </span>
            </div>
          </ScCard>
        ))}
      </div>

      <div className="mt-6 text-center">
        <Link href="/employer/applicants" className="text-[13px] font-semibold text-sc-primary hover:underline">
          Xem tất cả →
        </Link>
      </div>
    </div>
  );
}
