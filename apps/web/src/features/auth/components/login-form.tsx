'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import type { FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { ROLE_HOME } from '@/types/role';
import { useLogin } from '../api/auth-api';

export function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get('next');
  const login = useLogin();

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    login.mutate(
      { email: String(form.get('email')), password: String(form.get('password')) },
      { onSuccess: (session) => router.replace(safeNext(next) ?? ROLE_HOME[session.role]) },
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Email" id="email">
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label="Mật khẩu" id="password">
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </Field>
      {login.error && <p role="alert" className="text-sm text-danger">{login.error.message}</p>}
      <Button type="submit" loading={login.isPending} className="w-full">Đăng nhập</Button>
      <p className="text-center text-sm text-slate-500">
        Chưa có tài khoản? <Link href="/register" className="text-primary-600 hover:underline">Đăng ký</Link>
      </p>
    </form>
  );
}

/** Only same-site paths, never an absolute URL from the query string (open-redirect guard). */
function safeNext(next: string | null): string | null {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : null;
}
