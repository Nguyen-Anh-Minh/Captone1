import { Suspense } from 'react';
import { LoginForm } from '@/features/auth/components/login-form';

export const metadata = { title: 'Đăng nhập | Smart Career' };

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-slate-500">Đang tải...</div>}>
      <LoginForm />
    </Suspense>
  );
}
