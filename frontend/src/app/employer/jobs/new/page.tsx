import { ScPage } from '@/components/sc/page';
import { NewJob } from '@/features/employer-jobs/components/edit-job';

export const metadata = { title: 'Tạo tin tuyển dụng | Smart Career' };

/** 7-step job wizard; ?from=<jobId> duplicates an existing job ("Nhân bản"). */
export default function Page({ searchParams }: { searchParams: { from?: string } }) {
  return <ScPage><NewJob fromId={searchParams.from} /></ScPage>;
}
