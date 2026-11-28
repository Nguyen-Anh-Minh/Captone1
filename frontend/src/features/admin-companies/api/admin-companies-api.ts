import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';

/** Status shown to the Admin (Core AdminCompaniesService): suspension wins over verification. */
export type CompanyAdminStatus = 'PENDING' | 'INFO_REQUESTED' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED';

export interface AdminCompany {
  id: string;
  name: string;
  industry: string | null;
  location: string | null;
  website: string | null;
  sizeRange: string | null;
  logoUrl: string | null;
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
  status: CompanyAdminStatus;
  verifiedAt: string | null;
  suspendedAt: string | null;
  suspensionReason: string | null;
  infoRequestedAt: string | null;
  infoRequestNote: string | null;
  createdAt: string | null;
  owner: { id: string; email: string; fullName: string; status: string; deleted: boolean };
  totalJobs: number;
  openJobs: number;
  pendingJobs: number;
}

export interface AdminCompanyDetail extends AdminCompany {
  description: string | null;
  jobs: { id: string; title: string; status: string; createdAt: string | null; expiresAt: string | null; applications: number }[];
  history: { id: string; actorName: string | null; action: string; outcome: string; summary: Record<string, unknown> | null; createdAt: string }[];
  moderation: { action: string; reason: string | null; createdAt: string; adminName: string | null }[];
}

export interface CompanyQuery { status?: CompanyAdminStatus; q?: string; sort?: 'createdAt' | 'name' | 'openJobs'; page: number; size: 10 | 20 | 50 }

export const adminCompanyKeys = {
  all: ['admin', 'companies'] as const,
  list: (q: CompanyQuery) => ['admin', 'companies', 'list', q] as const,
  detail: (id: string) => ['admin', 'companies', 'detail', id] as const,
};

export function useAdminCompanies(q: CompanyQuery) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== '') p.set(k, String(v));
  return useQuery({
    queryKey: adminCompanyKeys.list(q),
    queryFn: () => apiClient<{ items: AdminCompany[]; total: number; counts: Partial<Record<CompanyAdminStatus, number>> }>(`/admin/companies?${p}`),
    placeholderData: keepPreviousData,
  });
}

export function useAdminCompany(id: string | null) {
  return useQuery({
    queryKey: adminCompanyKeys.detail(id ?? ''),
    queryFn: () => apiClient<AdminCompanyDetail>(`/admin/companies/${id}`),
    enabled: !!id,
  });
}

export type CompanyAction = 'APPROVE' | 'REJECT' | 'REQUEST_INFO' | 'SUSPEND' | 'UNSUSPEND';

/** Approve / reject keep the existing moderation endpoint; the others are the §22.5 additions. */
export function useCompanyAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action, reason }: { id: string; action: CompanyAction; reason?: string }) => {
      if (action === 'APPROVE' || action === 'REJECT') {
        return apiClient<unknown>(`/admin/companies/${id}/verification`, { method: 'PATCH', body: JSON.stringify({ action, reason }) });
      }
      const path = { REQUEST_INFO: 'request-info', SUSPEND: 'suspend', UNSUSPEND: 'unsuspend' }[action];
      return apiClient<unknown>(`/admin/companies/${id}/${path}`, { method: 'POST', body: action === 'UNSUSPEND' ? undefined : JSON.stringify({ reason }) });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin'] }),
  });
}
