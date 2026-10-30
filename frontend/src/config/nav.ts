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
    ],
  },
  BUSINESS: {
    title: 'Nhà tuyển dụng',
    items: [
      { href: '/employer', label: 'Tổng quan' },
      { href: '/jobs', label: 'Khám phá ứng viên' },
    ],
  },
  ADMIN: {
    title: 'Quản trị',
    items: [
      { href: '/admin', label: 'Tổng quan' },
      { href: '/styleguide', label: 'Design Tokens' },
    ],
  },
};
