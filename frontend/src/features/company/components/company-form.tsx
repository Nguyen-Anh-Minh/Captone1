'use client';

import { useState, type FormEvent } from 'react';
import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { StatusBadge } from '@/components/feedback/status-badge';
import { useToast } from '@/components/feedback/toast';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { useMyCompany, useUpdateCompany } from '../api/company-api';
import { SIZE_RANGES, type Company, type CompanyInput } from '../types';

export function CompanyForm() {
  const query = useMyCompany();
  if (query.isPending) return <LoadingSkeleton rows={3} className="[&>div]:h-32" />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => query.refetch()} />;
  return <CompanyEditor company={query.data} />;
}

function toInput(c: Company): Required<CompanyInput> {
  return {
    name: c.name,
    industry: c.industry ?? '',
    sizeRange: c.sizeRange ?? '',
    location: c.location ?? '',
    website: c.website ?? '',
    description: c.description ?? '',
  };
}

function CompanyEditor({ company }: { company: Company }) {
  const toast = useToast();
  const update = useUpdateCompany();
  const [values, setValues] = useState(() => toInput(company));
  const [nameError, setNameError] = useState<string>();

  const set = (key: keyof CompanyInput, value: string) => setValues((prev) => ({ ...prev, [key]: value }));

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const name = values.name.trim();
    if (!name) return setNameError('Vui lòng nhập tên công ty.');
    if (name.length > 200) return setNameError('Tối đa 200 ký tự.');
    setNameError(undefined);
    const optional = (v: string) => v.trim() || undefined;
    update.mutate(
      {
        name,
        industry: optional(values.industry),
        sizeRange: optional(values.sizeRange),
        location: optional(values.location),
        website: optional(values.website),
        description: optional(values.description),
      },
      { onSuccess: () => toast('Đã lưu thông tin công ty.', 'success'), onError: (err) => toast(err.message, 'danger') },
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-3xl space-y-5 rounded-card border border-border bg-surface p-6 shadow-subtle">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-navy-800">Hồ sơ công ty</h2>
        <StatusBadge kind="company" status={company.verificationStatus} />
      </div>
      {company.verificationStatus === 'PENDING' && (
        <p className="rounded-control bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          Công ty đang chờ Admin xác minh. Tin tuyển dụng chỉ hiển thị sau khi được duyệt.
        </p>
      )}
      <Field label="Tên công ty" id="company-name" required error={nameError}>
        <Input id="company-name" maxLength={200} value={values.name} onChange={(e) => set('name', e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Lĩnh vực" id="company-industry">
          <Input id="company-industry" value={values.industry} onChange={(e) => set('industry', e.target.value)} />
        </Field>
        <Field label="Quy mô (nhân sự)" id="company-size">
          <Select id="company-size" value={values.sizeRange} onChange={(e) => set('sizeRange', e.target.value)}>
            <option value="">Chọn quy mô</option>
            {SIZE_RANGES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Địa chỉ" id="company-location">
          <Input id="company-location" value={values.location} onChange={(e) => set('location', e.target.value)} />
        </Field>
        <Field label="Website" id="company-website">
          <Input id="company-website" type="url" placeholder="https://" value={values.website} onChange={(e) => set('website', e.target.value)} />
        </Field>
      </div>
      <Field label="Giới thiệu công ty" id="company-description">
        <Textarea id="company-description" rows={5} value={values.description} onChange={(e) => set('description', e.target.value)} />
      </Field>
      <div className="flex justify-end">
        <Button type="submit" loading={update.isPending}>
          Lưu thông tin
        </Button>
      </div>
    </form>
  );
}
