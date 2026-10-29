'use client';

import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import type { RegisterInput } from '../types';
import { useRegister } from '../api/auth-api';
import { authErrorMessage } from '../utils/auth-messages';

const MIN_PASSWORD = 8;

export function RegisterForm() {
  const register = useRegister();
  const [mismatch, setMismatch] = useState(false);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const passwordsMatch = form.get('password') === form.get('confirm');
    setMismatch(!passwordsMatch);
    if (!passwordsMatch) return;
    register.mutate({
      fullName: String(form.get('fullName')),
      email: String(form.get('email')),
      password: String(form.get('password')),
      role: form.get('role') as RegisterInput['role'],
    });
  }

  if (register.isSuccess) {
    return (
      <div className="space-y-3 text-center">
        <p className="font-medium text-slate-800">Đăng ký thành công.</p>
        {register.data.status === 'PENDING' && (
          <p className="text-sm text-slate-500">Tài khoản nhà tuyển dụng cần quản trị viên duyệt trước khi đăng nhập.</p>
        )}
        <Link href="/login" className="text-primary-600 hover:underline">Đến trang đăng nhập</Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Bạn là" id="role">
        <Select id="role" name="role" defaultValue="STUDENT">
          <option value="STUDENT">Sinh viên tìm việc</option>
          <option value="BUSINESS">Nhà tuyển dụng</option>
        </Select>
      </Field>
      <Field label="Họ và tên" id="fullName">
        <Input id="fullName" name="fullName" autoComplete="name" required maxLength={150} />
      </Field>
      <Field label="Email" id="email">
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label={`Mật khẩu (tối thiểu ${MIN_PASSWORD} ký tự)`} id="password">
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={MIN_PASSWORD} maxLength={72} required />
      </Field>
      <Field label="Nhập lại mật khẩu" id="confirm" error={mismatch ? 'Mật khẩu nhập lại không khớp.' : undefined}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      {register.error && <p role="alert" className="text-sm text-danger">{authErrorMessage(register.error)}</p>}
      <Button type="submit" loading={register.isPending} className="w-full">Đăng ký</Button>
    </form>
  );
}
