import { PageHeader } from '@/components/layout/page-header';
import { UsersTable } from '@/features/admin-users/components/users-table';

export const metadata = { title: 'Quản lý tài khoản | Smart Career' };

export default function Page() {
  return (
    <div className="space-y-6">
      <PageHeader title="Quản lý tài khoản" description="Tìm kiếm, duyệt, khoá hoặc mở khoá tài khoản người dùng." />
      <UsersTable />
    </div>
  );
}
