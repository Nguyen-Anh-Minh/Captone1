'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/components/feedback/toast';
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { useOnbCvs, useOnbMe, useOnbProfile, type OnbProfile } from '../api/onboarding-api';
import { latestVersion, type ProfileDraft } from '../utils/review';
import { CreateCvDialog } from './create-cv-dialog';
import { CvReviewForm, type ReviewSeed } from './cv-review-form';
import { CvScanning } from './cv-scanning';

const draftOf = (p: OnbProfile | undefined, summaryFromCv: string | null): ProfileDraft => ({
  headline: p?.headline ?? '', summary: p?.summary || summaryFromCv || '', field: p?.field ?? '', location: p?.location ?? '',
  salaryMin: p?.desiredSalaryMin != null ? String(p.desiredSalaryMin) : '', salaryMax: p?.desiredSalaryMax != null ? String(p.desiredSalaryMax) : '',
  careerLevel: p?.careerLevel ?? '', employmentType: p?.employmentType ?? '',
});

/**
 * /student/cv/new — after "Tải CV lên": scan screen until the CV is read, then back to "CV của tôi" (state comes from
 * the server, so F5 lands on the right step). `?mode=manual`: the step-by-step profile form (no CV).
 */
export function CvOnboardingPage() {
  const params = useSearchParams();
  const manual = params.get('mode') === 'manual';
  const fileName = params.get('file');
  const [dialog, setDialog] = useState(false);
  const router = useRouter();
  const toast = useToast();
  const qc = useQueryClient();
  const me = useOnbMe();
  const profile = useOnbProfile();

  const [poll, setPoll] = useState(!manual);
  const cvs = useOnbCvs(poll);
  const cv = cvs.data?.[0] ?? null;
  const version = latestVersion(cvs.data);
  const parsing = version ? version.parseStatus === 'UPLOADED' || version.parseStatus === 'PARSING' : false;
  const parsed = version?.parseStatus === 'PARSED';
  useEffect(() => { if (cvs.isSuccess) setPoll(parsing); }, [cvs.isSuccess, parsing]);

  // Upload flow ends when the CV is read: no review form (user feedback 19/12). Pages that depend on the CV are
  // refreshed now, so "Phù hợp với CV" on /jobs shows the new matches without F5, then back to "CV của tôi".
  const done = useRef(false);
  useEffect(() => {
    if (manual || !parsed || done.current) return;
    done.current = true;
    for (const k of [['cvs'], ['profile'], ['career'], ['jobs', 'recommended'], ['cv-onboarding']]) void qc.invalidateQueries({ queryKey: k });
    toast('Đã phân tích CV xong. Kỹ năng đã được cập nhật vào hồ sơ.', 'success');
    router.replace('/student/cv');
  }, [manual, parsed, qc, router, toast]);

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

  return (
    <Shell title="Tải CV lên" back={back}>
      <ScCard><CvScanning fileName={fileName ?? cv?.name ?? null} step={parsed ? 2 : version.parseStatus === 'UPLOADED' ? 0 : 1} /></ScCard>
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
