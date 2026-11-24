import { PageHeader } from '@/components/layout/page-header';
import { BankReview } from '@/features/admin-banks/components/bank-review';

export const metadata = { title: 'Duyệt bộ câu đánh giá | Smart Career' };

export default function Page() {
  return (
    <div className="space-y-6">
      <PageHeader title="Duyệt bộ câu đánh giá" description="Bộ câu AI soạn chỉ được tính là “đã xác thực” trong OKF sau khi được duyệt." />
      <BankReview />
    </div>
  );
}
