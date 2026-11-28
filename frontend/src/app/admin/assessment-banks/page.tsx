import { ScPage, ScPageTitle } from '@/components/sc/page';
import { BankReview } from '@/features/admin-banks/components/bank-review';

export const metadata = { title: 'Duyệt bộ câu đánh giá | Smart Career' };

export default function Page() {
  return (
    <ScPage className="max-w-none space-y-6 lg:px-8">
      <ScPageTitle title="Duyệt bộ câu đánh giá" description="Bộ câu AI soạn chỉ được tính là “đã xác thực” sau khi được duyệt." />
      <BankReview />
    </ScPage>
  );
}
