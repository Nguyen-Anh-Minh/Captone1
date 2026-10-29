import { Suspense } from 'react';
import { LoginForm } from '@/features/auth/components/login-form';

export const metadata = { title: 'Đăng nhập | Smart Career' };

export default function LoginPage() {
  return (
    <>
      <h1 className="mb-6 text-xl font-semibold">Đăng nhập</h1>
      <Suspense>
        <LoginForm />
      </Suspense>
    </>
  );
}
