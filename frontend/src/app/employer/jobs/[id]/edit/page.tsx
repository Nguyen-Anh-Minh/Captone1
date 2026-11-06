import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { EditJob } from '@/features/employer-jobs/components/edit-job';

export const metadata = { title: 'Sửa tin tuyển dụng | Smart Career' };

export default function Page({ params }: { params: { id: string } }) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link href="/employer" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-sc-primary hover:underline">
        <ArrowLeft className="h-4 w-4" />
        Quay lại tin đã đăng
      </Link>
      <h1 className="mb-6 mt-3 text-2xl font-extrabold text-sc-ink">Sửa tin tuyển dụng</h1>
      <EditJob jobId={params.id} />
    </div>
  );
}
