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
      { href: '/student/profile', label: 'Hồ sơ' },
      { href: '/jobs', label: 'Tìm việc' },
    ],
  },
  BUSINESS: {
    title: 'Nhà tuyển dụng',
    items: [{ href: '/employer', label: 'Tổng quan' }],
  },
  ADMIN: {
    title: 'Quản trị',
    items: [{ href: '/admin', label: 'Tổng quan' }],
  },
};
