import { JobDetailView } from '@/features/jobs/components/job-detail-view';

export const metadata = {
  title: 'Chi tiết việc làm | Smart Career',
};

/** FE-1 — Job Detail theo UI Design Document v1.2, mục 2.1.11 (route mới /jobs/[id]). */
export default function JobDetailPage({ params }: { params: { id: string } }) {
  return (
    <div className="bg-white">
      <JobDetailView jobId={params.id} />
    </div>
  );
}
