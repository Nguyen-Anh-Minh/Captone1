import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { Cv, CvAccessEntry, CvAnalysisReport, CvSkillExtraction, CvVersion } from '../types';

export const cvKeys = {
  all: ['cvs'] as const,
  list: () => ['cvs', 'list'] as const,
  detail: (id: string) => ['cvs', id] as const,
  version: (cvId: string, versionId: string) => ['cvs', cvId, 'versions', versionId] as const,
  report: (versionId: string) => ['cvs', 'report', versionId] as const,
  accessLog: ['cvs', 'access-log'] as const,
  extractedSkills: (cvId: string, versionId: string) => ['cvs', cvId, 'versions', versionId, 'extracted-skills'] as const,
};

const isProcessing = (cvs: Cv[] | undefined) =>
  (cvs ?? []).some((cv) => (cv.versions ?? []).some((v) => v.parseStatus === 'UPLOADED' || v.parseStatus === 'PARSING'));

/** GET /cvs — refetches every 5 s while a version is still being parsed (UPLOADED / PARSING). */
export function useMyCvs() {
  return useQuery({
    queryKey: cvKeys.list(),
    queryFn: () => apiClient<Cv[]>('/cvs'),
    refetchInterval: (q) => (isProcessing(q.state.data) ? 5000 : false),
  });
}

/** Signed download link (5 minutes) of one version: GET /cvs/:cvId/versions/:versionId. */
export function useCvDownloadUrl() {
  return useMutation({
    mutationFn: async ({ cvId, versionId }: { cvId: string; versionId: string }) =>
      (await apiClient<CvVersion>(`/cvs/${cvId}/versions/${versionId}`)).downloadUrl ?? null,
  });
}

/** GET /cvs/access-log — employers that opened the student's CV through an application. */
export function useCvAccessLog() {
  return useQuery({ queryKey: cvKeys.accessLog, queryFn: () => apiClient<CvAccessEntry[]>('/cvs/access-log') });
}

export function useCvExtractedSkills(cvId: string, versionId: string, enabled: boolean) {
  return useQuery({
    queryKey: cvKeys.extractedSkills(cvId, versionId),
    queryFn: () => apiClient<CvSkillExtraction>(`/cvs/${cvId}/versions/${versionId}/extracted-skills`),
    enabled: enabled && Boolean(cvId && versionId),
  });
}

export function useApplyExtractedCvSkills(cvId: string, versionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (skills: Array<{ skillId: number; proficiency: number; years?: number }>) =>
      apiClient<void>(`/cvs/${cvId}/versions/${versionId}/apply-skills`, {
        method: 'POST',
        body: JSON.stringify({ skills }),
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['profile', 'me'] }),
        queryClient.invalidateQueries({ queryKey: cvKeys.extractedSkills(cvId, versionId) }),
      ]);
    },
  });
}

export function useCreateCv() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) =>
      apiClient<Cv>('/cvs', { method: 'POST', body: JSON.stringify({ name }) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cvKeys.list() });
    },
  });
}

export function useRenameCv() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ cvId, name }: { cvId: string; name: string }) =>
      apiClient<Cv>(`/cvs/${cvId}`, { method: 'PATCH', body: JSON.stringify({ name }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cvKeys.list() }),
  });
}

export function useDeleteCv() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (cvId: string) => apiClient<void>(`/cvs/${cvId}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cvKeys.list() }),
  });
}

export function useGiveConsent() {
  return useMutation({
    mutationFn: () => apiClient<void>('/cvs/consent', { method: 'POST' }),
  });
}

export function useUploadCvVersion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ cvId, file }: { cvId: string; file: File }) => {
      const formData = new FormData();
      formData.append('file', file);

      // Core returns 202 with { versionId, versionNo, parseStatus }
      return apiClient<{ versionId: string; versionNo: number; parseStatus: string }>(
        `/cvs/${cvId}/versions`,
        {
          method: 'POST',
          body: formData,
        },
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cvKeys.list() });
    },
  });
}

/** Mock sample report when parsing completes or for demo/evaluation */
export const SAMPLE_CV_REPORT: CvAnalysisReport = {
  overallScore: 84,
  candidateName: 'Nguyễn Văn A',
  targetRole: 'Frontend / Fullstack Intern',
  analyzedAt: '24/10/2026',
  summary:
    'Hồ sơ thể hiện nền tảng vững về lập trình Web (React, TypeScript, CSS hiện đại). Kỹ năng tư duy logic và triển khai giao diện đáp ứng 84% tiêu chuẩn đầu vào cho các vị trí Thực tập sinh và Fresher tại thị trường Đà Nẵng và TP.HCM. Cần bổ sung kiến thức về kiểm thử tự động (Unit Test) và quy trình CI/CD để đạt mức độ cạnh tranh cao nhất.',
  skillsPossessed: [
    { name: 'React.js & Next.js', marketDemand: 95, status: 'possessed', userLevel: 'Thành thạo (Level 4/5)', proficiencyRequired: 'Cần thiết' },
    { name: 'TypeScript & JavaScript ES6+', marketDemand: 92, status: 'possessed', userLevel: 'Khá (Level 3/5)', proficiencyRequired: 'Cần thiết' },
    { name: 'Tailwind CSS & Responsive UI', marketDemand: 88, status: 'possessed', userLevel: 'Tốt (Level 4/5)', proficiencyRequired: 'Cần thiết' },
    { name: 'RESTful API & Fetch / TanStack Query', marketDemand: 85, status: 'possessed', userLevel: 'Khá (Level 3/5)', proficiencyRequired: 'Cần thiết' },
    { name: 'Git & GitHub Workflow', marketDemand: 80, status: 'possessed', userLevel: 'Cơ bản (Level 3/5)', proficiencyRequired: 'Ưu tiên' },
  ],
  skillsMissing: [
    { name: 'Automated Testing (Jest / Vitest / Playwright)', marketDemand: 78, status: 'missing', proficiencyRequired: 'Nên có' },
    { name: 'State Management (Zustand / Redux Toolkit)', marketDemand: 74, status: 'missing', proficiencyRequired: 'Nên có' },
    { name: 'CI/CD Pipeline cơ bản (GitHub Actions)', marketDemand: 65, status: 'missing', proficiencyRequired: 'Điểm cộng' },
  ],
  recommendations: [
    {
      id: 1,
      title: 'Bổ sung dự án thực chiến có viết Unit Test',
      why: '78% tin tuyển dụng Frontend Intern hiện nay yêu cầu ứng viên có nhận thức về kiểm thử mã nguồn và hạn chế lỗi hồi quy.',
      action: 'Thêm test suite đơn giản bằng Vitest hoặc Jest cho 2 component chính trong dự án portfolio của bạn.',
      priority: 'high',
    },
    {
      id: 2,
      title: 'Làm nổi bật chỉ số định lượng trong phần Kinh nghiệm / Dự án',
      why: 'Mô tả chung chung "làm giao diện web" giảm 40% cơ hội lọt qua vòng thẩm định của nhà tuyển dụng kỹ thuật.',
      action: 'Viết lại: "Tối ưu tốc độ tải trang bằng Next.js SSR, giảm 35% thời gian render ban đầu; xây dựng 12 reusable components".',
      priority: 'high',
    },
    {
      id: 3,
      title: 'Đính kèm đường link demo trực tiếp đã triển khai',
      why: 'Nhà tuyển dụng dành trung bình dưới 60 giây cho một CV thực tập sinh, việc trải nghiệm sản phẩm trực tiếp giúp tạo ấn tượng mạnh mẽ.',
      action: 'Deploy dự án tiêu biểu lên Vercel/Render và đặt link live demo rõ ràng ở đầu đề mục dự án.',
      priority: 'medium',
    },
  ],
  matchingJobsCount: 14,
};

