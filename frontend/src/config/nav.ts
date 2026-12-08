import type { Role } from '@/types/role';

export interface NavItem {
  href: string;
  label: string;
  /** Sub-items shown in a hover / click menu under this item (candidate header only). */
  children?: { href: string; label: string; description?: string }[];
}

/** Sidebar menu per portal (FEATURE_MAP). Items are added when their feature is built. */
export const PORTAL_NAV: Record<Role, { title: string; items: NavItem[] }> = {
  STUDENT: {
    title: 'Sinh viên',
    items: [
      {
        href: '/jobs', label: 'Việc làm',
        children: [
          { href: '/jobs', label: 'Tìm việc làm', description: 'Tất cả tin đang mở, lọc theo ngành, nơi làm, cấp bậc' },
          { href: '/jobs?tab=match', label: 'Việc phù hợp với CV', description: 'Xếp theo độ phù hợp với CV hiện tại của bạn' },
          { href: '/student/saved', label: 'Việc đã lưu', description: 'Các tin bạn đã bấm lưu để xem lại' },
        ],
      },
      {
        href: '/student/profile', label: 'Hồ sơ & CV',
        children: [
          { href: '/student/profile', label: 'Hồ sơ', description: 'Thông tin, kinh nghiệm, kỹ năng, nguyện vọng' },
          { href: '/student/cv', label: 'CV', description: 'Tải lên, kết quả phân tích, lịch sử xem CV' },
        ],
      },
      { href: '/career', label: 'Bản đồ nghề nghiệp' },
      { href: '/skill-trends', label: 'Xu hướng kỹ năng' },
      { href: '/roadmap', label: 'Lộ trình học' },
      { href: '/assessments', label: 'Đánh giá kỹ năng' },
      { href: '/applications', label: 'Đơn ứng tuyển' },
      { href: '/assistant', label: 'Trợ lý AI' },
    ],
  },
  BUSINESS: {
    title: 'Nhà tuyển dụng',
    items: [
      { href: '/employer', label: 'Dashboard' },
      { href: '/employer/jobs', label: 'Tin tuyển dụng' },
      { href: '/employer/applicants', label: 'Ứng viên' },
      { href: '/employer/ranking', label: 'AI xếp hạng' },
      { href: '/employer/company', label: 'Công ty' },
    ],
  },
  ADMIN: {
    title: 'Quản trị',
    items: [
      { href: '/admin/users', label: 'Tài khoản' },
      { href: '/admin/companies', label: 'Duyệt công ty' },
      { href: '/admin/moderation', label: 'Kiểm duyệt tin' },
      { href: '/admin/assessment-banks', label: 'Duyệt bộ câu' },
      { href: '/admin/knowledge', label: 'Tri thức nghề nghiệp' },
    ],
  },
};
