import type { Role } from '@/types/role';

export interface NavItem {
  href: string;
  label: string;
}

/** Sidebar menu per portal (FEATURE_MAP). Items are added when their feature is built. */
export const PORTAL_NAV: Record<Role, { title: string; items: NavItem[] }> = {
  STUDENT: {
    title: 'Sinh viên',
    items: [
      { href: '/student', label: 'Tổng quan' },
      { href: '/student/cv', label: 'Báo cáo & Tải CV' },
      { href: '/student/profile', label: 'Hồ sơ năng lực' },
      { href: '/jobs', label: 'Tìm việc làm' },
      { href: '/student/applications', label: 'Đơn ứng tuyển' },
      { href: '/student/roadmap', label: 'Lộ trình học' },
      { href: '/student/assistant', label: 'Trợ lý AI' },
    ],
  },
  BUSINESS: {
    title: 'Nhà tuyển dụng',
    items: [
      { href: '/employer', label: 'Tin tuyển dụng' },
      { href: '/employer/jobs/new', label: 'Đăng tin' },
      { href: '/employer/applicants', label: 'Ứng viên' },
      { href: '/employer/company', label: 'Công ty' },
    ],
  },
  ADMIN: {
    title: 'Quản trị',
    items: [
      { href: '/admin', label: 'Tổng quan' },
      { href: '/admin/users', label: 'Tài khoản' },
      { href: '/admin/companies', label: 'Duyệt công ty' },
      { href: '/admin/moderation', label: 'Kiểm duyệt tin' },
    ],
  },
};
