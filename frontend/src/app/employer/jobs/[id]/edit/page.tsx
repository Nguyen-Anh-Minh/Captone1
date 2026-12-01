import { ScPage } from '@/components/sc/page';
import { EditJob } from '@/features/employer-jobs/components/edit-job';

export const metadata = { title: 'Sửa tin tuyển dụng | Smart Career' };

export default function Page({ params }: { params: { id: string } }) {
  return <ScPage><EditJob jobId={params.id} /></ScPage>;
}
