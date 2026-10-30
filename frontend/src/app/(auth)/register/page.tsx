import { Suspense } from 'react';
import { RegisterForm } from '@/features/auth/components/register-form';

export const metadata = { title: 'Đăng ký | Smart Career' };

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-slate-500">Đang tải...</div>}>
      <RegisterForm />
    </Suspense>
  );
}
