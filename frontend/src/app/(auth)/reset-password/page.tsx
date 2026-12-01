import { Suspense } from 'react';
import { ResetPasswordForm } from './reset-password-form';

export const metadata = { title: 'Đặt lại mật khẩu | Smart Career' };

/** useSearchParams (token from the link) needs a Suspense boundary. */
export default function Page() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordForm />
    </Suspense>
  );
}
