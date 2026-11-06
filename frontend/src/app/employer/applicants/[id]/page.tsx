import { ApplicantDetail } from '@/features/applicants/components/applicant-detail';

export const metadata = { title: 'Chi tiết ứng viên | Smart Career' };

/** FE-1 layout (UI Design Document v1.2, 2.1.18) + FE-2 data; [id] is the application id, ?jobId= its job. */
export default function Page({ params, searchParams }: { params: { id: string }; searchParams: { jobId?: string } }) {
  return <ApplicantDetail jobId={searchParams.jobId ?? null} applicationId={params.id} />;
}
