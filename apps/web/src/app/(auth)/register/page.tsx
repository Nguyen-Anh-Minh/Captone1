import { RegisterForm } from '@/features/auth/components/register-form';

export const metadata = { title: 'Đăng ký | Smart Career' };

export default function RegisterPage() {
  return (
    <>
      <h1 className="mb-6 text-xl font-semibold">Tạo tài khoản</h1>
      <RegisterForm />
    </>
  );
}
