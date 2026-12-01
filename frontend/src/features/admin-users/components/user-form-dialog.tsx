'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/toast';
import { ScField, ScInput, ScSelect } from '@/components/sc/field';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import type { Role } from '@/types/role';
import { ApiError } from '@/types/api';
import { useAdminUser, useCreateUser, useUpdateUser } from '../api/admin-users-api';
import { ROLE_LABEL } from '../types';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^[0-9+ ()-]*$/;

interface Values { email: string; fullName: string; phone: string; role: Role }
type Errors = Partial<Record<keyof Values, string>>;

function validate(v: Values, mode: 'create' | 'edit'): Errors {
  const e: Errors = {};
  if (mode === 'create' && !EMAIL.test(v.email.trim())) e.email = 'Email không hợp lệ.';
  if (!v.fullName.trim()) e.fullName = 'Vui lòng nhập họ tên.';
  else if (v.fullName.trim().length > 150) e.fullName = 'Tối đa 150 ký tự.';
  if (v.phone && (!PHONE.test(v.phone) || v.phone.length > 20)) e.phone = 'Chỉ gồm số, dấu cách, + ( ) -; tối đa 20 ký tự.';
  return e;
}

/**
 * Create (STUDENT / ADMIN; employer accounts come from registration) or edit (name, phone, role). The edit form carries
 * the row version it was loaded with: if another Admin saved in between, Core answers 409 and the form reloads.
 */
export function UserFormDialog({ mode, id, selfId, onClose }: { mode: 'create' | 'edit'; id: string | null; selfId?: string; onClose: () => void }) {
  const toast = useToast();
  const detail = useAdminUser(mode === 'edit' ? id : null);
  const create = useCreateUser();
  const update = useUpdateUser();
  const [values, setValues] = useState<Values>({ email: '', fullName: '', phone: '', role: 'STUDENT' });
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (mode === 'edit' && detail.data) {
      setValues({ email: detail.data.email, fullName: detail.data.fullName, phone: detail.data.phone ?? '', role: detail.data.role });
    }
  }, [mode, detail.data]);

  const pending = create.isPending || update.isPending;
  const original = detail.data;
  const self = !!original && original.id === selfId;
  // Core allows STUDENT ↔ ADMIN only (an employer owns a company and its jobs); the select reflects that.
  const roleOptions: Role[] = mode === 'create' ? ['STUDENT', 'ADMIN']
    : original?.role === 'BUSINESS' || self ? [original?.role ?? 'STUDENT'] : ['STUDENT', 'ADMIN'];

  function set<K extends keyof Values>(k: K, v: Values[K]) {
    setValues((s) => ({ ...s, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found = validate(values, mode);
    setErrors(found);
    setServerError(null);
    if (Object.keys(found).length) return;
    try {
      if (mode === 'create') {
        const out = await create.mutateAsync({
          email: values.email.trim(), fullName: values.fullName.trim(), phone: values.phone.trim() || undefined,
          role: values.role === 'ADMIN' ? 'ADMIN' : 'STUDENT',
        });
        toast(out.inviteSent
          ? `Đã tạo tài khoản. Liên kết đặt mật khẩu đã được gửi tới ${out.email}.`
          : 'Đã tạo tài khoản. Chưa gửi được liên kết đặt mật khẩu, hãy gửi lại từ menu thao tác.', 'success');
      } else if (original) {
        await update.mutateAsync({
          id: original.id, version: original.version,
          fullName: values.fullName.trim() !== original.fullName ? values.fullName.trim() : undefined,
          phone: values.phone.trim() !== (original.phone ?? '') ? values.phone.trim() : undefined,
          role: values.role !== original.role ? values.role : undefined,
        });
        toast(values.role !== original.role
          ? 'Đã lưu. Người dùng phải đăng nhập lại vì vai trò đã thay đổi.'
          : 'Đã lưu thay đổi.', 'success');
      }
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && mode === 'edit') await detail.refetch();
      setServerError(err instanceof Error ? err.message : 'Không lưu được');
    }
  }

  const unchanged = mode === 'edit' && !!original && values.fullName.trim() === original.fullName
    && values.phone.trim() === (original.phone ?? '') && values.role === original.role;

  return (
    <Dialog
      open
      onClose={onClose}
      title={mode === 'create' ? 'Tạo người dùng' : 'Chỉnh sửa người dùng'}
      description={mode === 'create'
        ? 'Tài khoản được tạo không có mật khẩu: người dùng nhận email để tự đặt mật khẩu (hiệu lực 1 giờ). Tài khoản Nhà tuyển dụng được tạo qua đăng ký kèm doanh nghiệp.'
        : 'Mọi thay đổi được ghi vào nhật ký hoạt động.'}
      maxWidth="lg"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose} disabled={pending}>Huỷ bỏ</Button>
          <Button size="sm" type="submit" form="admin-user-form" loading={pending} disabled={unchanged}>
            {mode === 'create' ? 'Tạo tài khoản' : 'Lưu thay đổi'}
          </Button>
        </>
      }
    >
      {mode === 'edit' && detail.isPending ? <LoadingSkeleton rows={3} /> : mode === 'edit' && detail.isError ? (
        <ErrorState message={detail.error.message} onRetry={() => detail.refetch()} />
      ) : (
        <form id="admin-user-form" onSubmit={submit} noValidate className="space-y-4">
          {serverError && <p role="alert" className="rounded-lg bg-sc-error-bg px-3 py-2 text-[13px] text-sc-danger-text">{serverError}</p>}
          <ScField label="Email" htmlFor="auf-email" hint={mode === 'edit' ? 'Email là định danh đăng nhập, không đổi tại đây.' : undefined}>
            <ScInput id="auf-email" type="email" value={values.email} disabled={mode === 'edit'} autoComplete="off"
              onChange={(e) => set('email', e.target.value)} aria-invalid={!!errors.email} aria-describedby={errors.email ? 'auf-email-err' : undefined} />
            {errors.email && <p id="auf-email-err" className="text-xs text-sc-danger-text">{errors.email}</p>}
          </ScField>
          <ScField label="Họ và tên" htmlFor="auf-name">
            <ScInput id="auf-name" value={values.fullName} maxLength={150} onChange={(e) => set('fullName', e.target.value)}
              aria-invalid={!!errors.fullName} aria-describedby={errors.fullName ? 'auf-name-err' : undefined} />
            {errors.fullName && <p id="auf-name-err" className="text-xs text-sc-danger-text">{errors.fullName}</p>}
          </ScField>
          <ScField label="Số điện thoại (không bắt buộc)" htmlFor="auf-phone">
            <ScInput id="auf-phone" value={values.phone} maxLength={20} inputMode="tel" onChange={(e) => set('phone', e.target.value)}
              aria-invalid={!!errors.phone} aria-describedby={errors.phone ? 'auf-phone-err' : undefined} />
            {errors.phone && <p id="auf-phone-err" className="text-xs text-sc-danger-text">{errors.phone}</p>}
          </ScField>
          <ScField label="Vai trò" htmlFor="auf-role" hint={
            mode === 'edit' && original?.role === 'BUSINESS' ? 'Không đổi được vai trò Nhà tuyển dụng (gắn với doanh nghiệp và tin tuyển dụng).'
              : self ? 'Bạn không thể đổi vai trò của chính mình.'
                : 'Chỉ đổi được giữa Sinh viên và Quản trị viên. Sinh viên đã có CV hoặc đơn ứng tuyển không đổi được sang Quản trị viên.'}>
            <ScSelect id="auf-role" value={values.role} disabled={roleOptions.length < 2} onChange={(e) => set('role', e.target.value as Role)}>
              {roleOptions.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
            </ScSelect>
          </ScField>
        </form>
      )}
    </Dialog>
  );
}
