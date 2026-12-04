import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { CompanyForm } from '@/features/company/components/company-form';
import { CompanyMembersPanel } from '@/features/company/components/company-members';

export const metadata = { title: 'Thông tin công ty | Smart Career' };

export default function Page() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-24 pt-8 sm:px-6">
      <Link href="/employer" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-sc-primary hover:underline">
        <ArrowLeft className="h-4 w-4" />
        Quay lại đăng tin tuyển dụng
      </Link>
      <h1 className="mb-6 mt-3 text-[26px] font-bold text-sc-primary">Thông tin công ty</h1>
      <CompanyForm />
      <div className="mt-6">
        <CompanyMembersPanel />
      </div>
    </div>
  );
}
