'use client';

import { useState, type FormEvent } from 'react';
import { ErrorState, LoadingSkeleton } from '@/components/feedback/states';
import { statusLabel } from '@/components/feedback/status-badge';
import { useToast } from '@/components/feedback/toast';
import { ScBadge, type ScBadgeKind } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScField, ScInput, ScSelect, ScTextarea } from '@/components/sc/field';
import { useMyCompany, useUpdateCompany } from '../api/company-api';
import { SIZE_RANGES, type Company, type CompanyInput, type CompanyVerification } from '../types';

const VERIFICATION_KIND: Record<CompanyVerification, ScBadgeKind> = { PENDING: 'neutral', VERIFIED: 'success', REJECTED: 'error' };

/** Company profile of the signed-in employer (GET/PUT /companies/me). */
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
    <ScCard className="max-w-3xl p-5 sm:p-6">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[18px] font-bold text-sc-primary">Hồ sơ công ty</h2>
          <ScBadge kind={VERIFICATION_KIND[company.verificationStatus]} icon={null}>
            {statusLabel('company', company.verificationStatus)}
          </ScBadge>
        </div>
        {company.verificationStatus === 'PENDING' && (
          <p className="rounded-[8px] bg-sc-surface/40 p-3 text-xs text-sc-ink">
            Công ty đang chờ Admin xác minh. Tin tuyển dụng chỉ hiển thị sau khi được duyệt.
          </p>
        )}
        <ScField label="Tên công ty" htmlFor="company-name">
          <ScInput id="company-name" maxLength={200} value={values.name} onChange={(e) => set('name', e.target.value)} />
          {nameError && (
            <p role="alert" className="text-xs font-medium text-sc-danger-text">
              {nameError}
            </p>
          )}
        </ScField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ScField label="Lĩnh vực" htmlFor="company-industry">
            <ScInput id="company-industry" value={values.industry} onChange={(e) => set('industry', e.target.value)} />
          </ScField>
          <ScField label="Quy mô (nhân sự)" htmlFor="company-size">
            <ScSelect id="company-size" value={values.sizeRange} onChange={(e) => set('sizeRange', e.target.value)}>
              <option value="">— Chọn quy mô —</option>
              {SIZE_RANGES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </ScSelect>
          </ScField>
          <ScField label="Địa chỉ" htmlFor="company-location">
            <ScInput id="company-location" value={values.location} onChange={(e) => set('location', e.target.value)} />
          </ScField>
          <ScField label="Website" htmlFor="company-website">
            <ScInput id="company-website" type="url" placeholder="https://" value={values.website} onChange={(e) => set('website', e.target.value)} />
          </ScField>
        </div>
        <ScField label="Giới thiệu công ty" htmlFor="company-description">
          <ScTextarea id="company-description" rows={5} value={values.description} onChange={(e) => set('description', e.target.value)} />
        </ScField>
        <ScButton type="submit" disabled={update.isPending}>
          {update.isPending ? 'Đang lưu…' : 'Lưu thông tin'}
        </ScButton>
      </form>
    </ScCard>
  );
}
