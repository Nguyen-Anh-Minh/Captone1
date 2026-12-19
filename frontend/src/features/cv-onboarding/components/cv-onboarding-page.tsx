'use client';

import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { regroupExperience } from '@/features/profile/utils/cv-lines';
import {
  useOnbCvs, useOnbExtracted, useOnbHighlights, useOnbMe, useOnbProfile, useOnbReview, type OnbProfile,
} from '../api/onboarding-api';
import { latestVersion, type ProfileDraft } from '../utils/review';
import { CreateCvDialog } from './create-cv-dialog';
import { CvReviewForm, type ReviewSeed } from './cv-review-form';
import { CvScanning } from './cv-scanning';

/** The reading of sections may lag the parse; after this long the form opens with what is there. */
const SECTIONS_WAIT_MS = 90_000;

const draftOf = (p: OnbProfile | undefined, summaryFromCv: string | null): ProfileDraft => ({
  headline: p?.headline ?? '', summary: p?.summary || summaryFromCv || '', field: p?.field ?? '', location: p?.location ?? '',
  salaryMin: p?.desiredSalaryMin != null ? String(p.desiredSalaryMin) : '', salaryMax: p?.desiredSalaryMax != null ? String(p.desiredSalaryMax) : '',
  careerLevel: p?.careerLevel ?? '', employmentType: p?.employmentType ?? '',
});

/**
 * /student/cv/new — after "Tải CV lên": scan screen until the CV is read, then the review form (state comes from the
 * server, so F5 or coming back later lands on the right step). `?mode=manual`: the same form without a CV.
 */
export function CvOnboardingPage() {
  const params = useSearchParams();
  const manual = params.get('mode') === 'manual';
  const fileName = params.get('file');
  const [dialog, setDialog] = useState(false);
  const me = useOnbMe();
  const profile = useOnbProfile();

  const [poll, setPoll] = useState(!manual);
  const cvs = useOnbCvs(poll);
  const cv = cvs.data?.[0] ?? null;
  const version = latestVersion(cvs.data);
  const parsing = version ? version.parseStatus === 'UPLOADED' || version.parseStatus === 'PARSING' : false;
  const parsed = version?.parseStatus === 'PARSED';
  useEffect(() => { if (cvs.isSuccess) setPoll(parsing); }, [cvs.isSuccess, parsing]);

  const parsedAt = useRef<number | null>(null);
  if (parsed && parsedAt.current === null) parsedAt.current = Date.now();
  const [timedOut, setTimedOut] = useState(false);
  const review = useOnbReview(!manual && parsed, !manual && parsed && !timedOut);
  const sectionsPending = !review.data || (review.data.cvVersionId === version?.id && review.data.status === 'PENDING')
    || (review.data.cvVersionId !== null && review.data.cvVersionId !== version?.id);
  useEffect(() => {
    if (!parsed || !sectionsPending) return;
    const left = SECTIONS_WAIT_MS - (Date.now() - (parsedAt.current ?? Date.now()));
    const t = setTimeout(() => setTimedOut(true), Math.max(0, left));
    return () => clearTimeout(t);
  }, [parsed, sectionsPending]);
  const sectionsReady = parsed && (!sectionsPending || timedOut);

  const highlights = useOnbHighlights(sectionsReady);
  const extracted = useOnbExtracted(sectionsReady && cv ? cv.id : null, sectionsReady && version ? version.id : null);

  const back = (
    <ScButton href="/student/cv" variant="outline" leftIcon={<ArrowLeft className="h-4 w-4" />}>Về CV của tôi</ScButton>
  );

  if (me.isError || profile.isError) {
    return <ErrorState message={(me.error ?? profile.error)?.message ?? 'Không tải được dữ liệu.'} onRetry={() => { void me.refetch(); void profile.refetch(); }} />;
  }

  if (manual) {
    if (!me.data || !profile.data) return <ScCard className="p-6"><LoadingSkeleton rows={5} /></ScCard>;
    const seed: ReviewSeed = {
      me: me.data, profile: draftOf(profile.data, null), sections: null, review: null, projects: [], cvSkills: [],
      ownSkills: profile.data.skills, cv: null,
    };
    return <Shell title="Tạo hồ sơ theo từng bước" subtitle="Nhập thông tin chính và mong muốn công việc để nhận gợi ý việc làm phù hợp." back={back}><CvReviewForm seed={seed} /></Shell>;
  }

  if (cvs.isPending) return <ScCard className="p-6"><LoadingSkeleton rows={4} /></ScCard>;
  if (cvs.isError) return <ErrorState message={cvs.error.message} onRetry={() => cvs.refetch()} />;

  if (!version || version.parseStatus === 'FAILED') {
    return (
      <Shell title="Tải CV lên" back={back}>
        <ScCard className="flex flex-col items-center gap-3 p-10 text-center">
          {version && <AlertTriangle className="h-8 w-8 text-sc-danger-text" aria-hidden="true" />}
          <p className="text-[16px] font-bold text-sc-ink">{version ? 'Không đọc được CV này' : 'Bạn chưa tải CV nào'}</p>
          {version?.parseError && <p className="max-w-md text-[14px] text-sc-muted">{version.parseError}</p>}
          <ScButton onClick={() => setDialog(true)}>{version ? 'Tải lại CV' : 'Tạo CV'}</ScButton>
        </ScCard>
        <CreateCvDialog open={dialog} onClose={() => setDialog(false)} cvId={cv?.id ?? null} />
      </Shell>
    );
  }

  const loadingRest = !me.data || !profile.data || highlights.isPending || extracted.isPending;
  if (!sectionsReady || loadingRest) {
    const step = parsing ? (version.parseStatus === 'UPLOADED' ? 0 : 1) : 2;
    return <Shell title="Tải CV lên" back={back}><ScCard><CvScanning fileName={fileName ?? cv?.name ?? null} step={step} /></ScCard></Shell>;
  }

  const r = review.data;
  const sameVersion = r?.cvVersionId === version.id;
  const base = sameVersion ? (r?.saved ?? (r?.ai ? { ...r.ai, experience: regroupExperience(r.ai.experience) } : null)) : null;
  const seed: ReviewSeed = {
    me: me.data,
    profile: draftOf(profile.data, highlights.data?.highlights?.summary ?? null),
    sections: base ?? { education: [], experience: [], certifications: [] },
    review: sameVersion && r ? { cvVersionId: version.id, rowVersion: r.rowVersion } : null,
    projects: highlights.data?.highlights?.projects ?? [],
    cvSkills: extracted.data?.skills ?? [],
    ownSkills: profile.data!.skills,
    cv: cv ? { cvId: cv.id, versionId: version.id } : null,
  };
  return (
    <Shell title="Kiểm tra thông tin từ CV" subtitle="Hệ thống đã điền sẵn từ CV của bạn. Hãy sửa nếu chưa đúng và bổ sung mong muốn công việc." back={back}>
      {!seed.review && (
        <p className="mb-4 rounded-[8px] bg-sc-match-bg px-4 py-2 text-[13px] text-sc-match-text">
          Chưa đọc xong học vấn / kinh nghiệm từ CV. Bạn vẫn có thể lưu kỹ năng và mong muốn ngay; các mục còn lại xem lại sau ở “Xem lại dữ liệu CV”.
        </p>
      )}
      <CvReviewForm key={version.id} seed={seed} />
    </Shell>
  );
}

function Shell({ title, subtitle, back, children }: { title: string; subtitle?: string; back: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-[900px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-bold text-sc-primary">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-sc-muted">{subtitle}</p>}
        </div>
        {back}
      </div>
      {children}
    </div>
  );
}
