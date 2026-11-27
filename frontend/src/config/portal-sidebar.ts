import {
  Briefcase, Building2, CalendarClock, FilePlus2, KanbanSquare, LayoutDashboard, Search, Sparkles,
  type LucideIcon,
} from 'lucide-react';

export interface SidebarItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Exact match only (a parent route such as /employer must not stay active on its children). */
  exact?: boolean;
}

export interface SidebarGroup {
  title: string;
  items: SidebarItem[];
}

/**
 * HR Portal sidebar. Only features that are really implemented are listed (MASTER PROMPT HR §7.2): "Talent Pool",
 * "Assessment", "Báo cáo", "Cài đặt" come back when their screens exist. "So sánh ứng viên" lives in the ranking page.
 */
export const EMPLOYER_SIDEBAR: SidebarGroup[] = [
  { title: 'Tổng quan', items: [{ href: '/employer', label: 'Dashboard', icon: LayoutDashboard, exact: true }] },
  {
    title: 'Tuyển dụng',
    items: [
      { href: '/employer/jobs', label: 'Tin tuyển dụng', icon: Briefcase, exact: true },
      { href: '/employer/jobs/new', label: 'Tạo tin tuyển dụng', icon: FilePlus2, exact: true },
      { href: '/employer/applicants', label: 'Quản lý ứng viên (ATS)', icon: KanbanSquare },
      { href: '/employer/ranking', label: 'AI xếp hạng ứng viên', icon: Sparkles },
      { href: '/employer/talent', label: 'Tìm kiếm ứng viên', icon: Search },
    ],
  },
  { title: 'Quản lý nhân tài', items: [{ href: '/employer/interviews', label: 'Lịch phỏng vấn', icon: CalendarClock }] },
  { title: 'Doanh nghiệp', items: [{ href: '/employer/company', label: 'Thông tin công ty', icon: Building2 }] },
];

/** Breadcrumb labels for routes that are not sidebar items (detail and edit pages). */
export const EMPLOYER_CRUMBS: { match: RegExp; label: string; parent?: { href: string; label: string } }[] = [
  { match: /^\/employer\/jobs\/[^/]+\/edit$/, label: 'Chỉnh sửa tin', parent: { href: '/employer/jobs', label: 'Tin tuyển dụng' } },
  { match: /^\/employer\/applicants\/[^/]+$/, label: 'Chi tiết ứng viên', parent: { href: '/employer/applicants', label: 'Quản lý ứng viên (ATS)' } },
];

