import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { Page } from '@/types/api';

export type CompanyVerification = 'PENDING' | 'VERIFIED' | 'REJECTED';

/** Item of GET /admin/companies (BE-2): company + owner account. */
export interface AdminCompany {
  id: string;
  name: string;
  industry: string | null;
  sizeRange: string | null;
  location: string | null;
  website: string | null;
  logoUrl: string | null;
  verificationStatus: CompanyVerification;
  verifiedAt: string | null;
  createdAt: string;
  ownerEmail: string;
  ownerName: string;
  ownerStatus: string;
}

export interface CompanyQuery {
  status: CompanyVerification;
  q?: string;
  page: number;
}

export const COMPANIES_PAGE_SIZE = 20;

export const adminCompanyKeys = {
  all: ['admin', 'companies'] as const,
  list: (q: CompanyQuery) => ['admin', 'companies', q] as const,
};

export function useAdminCompanies(q: CompanyQuery) {
  const params = new URLSearchParams({ status: q.status, page: String(q.page), size: String(COMPANIES_PAGE_SIZE) });
  if (q.q) params.set('q', q.q);
  return useQuery({
    queryKey: adminCompanyKeys.list(q),
    queryFn: () => apiClient<Page<AdminCompany>>(`/admin/companies?${params}`),
    placeholderData: keepPreviousData,
  });
}

/** PATCH /admin/companies/:id/verification — APPROVE kích hoạt luôn tài khoản chủ công ty; REJECT cần lý do. */
export function useVerifyCompany() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; action: 'APPROVE' | 'REJECT'; reason?: string }) =>
      apiClient<void>(`/admin/companies/${id}/verification`, { method: 'PATCH', body: JSON.stringify(body) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminCompanyKeys.all });
      queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
  });
}
