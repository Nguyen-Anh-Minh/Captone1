import { Suspense } from 'react';
import { LoadingSkeleton } from '@/components/feedback/states';
import { CompaniesAdmin } from '@/features/admin-companies/components/companies-admin';

export const metadata = { title: 'Quản lý doanh nghiệp | Smart Career' };

export default function Page() {
  return (
    <Suspense fallback={<LoadingSkeleton rows={6} className="m-8 [&>div]:h-14" />}>
      <CompaniesAdmin />
    </Suspense>
  );
}
