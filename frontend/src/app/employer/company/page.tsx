import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { CompanyForm } from '@/features/company/components/company-form';

export const metadata = { title: 'Thông tin công ty | Smart Career' };

export default function Page() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link href="/employer" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-sc-primary hover:underline">
        <ArrowLeft className="h-4 w-4" />
        Quay lại đăng tin tuyển dụng
      </Link>
      <h1 className="mb-6 mt-3 text-2xl font-extrabold text-sc-ink">Thông tin công ty</h1>
      <CompanyForm />
    </div>
  );
}
