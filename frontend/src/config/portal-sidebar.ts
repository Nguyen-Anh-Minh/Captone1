import {
  BookOpenCheck, Briefcase, Building2, CalendarClock, ClipboardCheck, Cpu, FilePlus2, History, KanbanSquare, LayoutDashboard, Network,
  Search, Sparkles, Users, type LucideIcon,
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


/**
 * Admin Control Center sidebar (MASTER PROMPT §22.2). Every item is a working screen backed by a Core API; AI Operations,
 * Monitoring and Data Quality come back when their screens exist (milestone 7).
 */
export const ADMIN_SIDEBAR: SidebarGroup[] = [
  { title: 'Tổng quan', items: [{ href: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true }] },
  {
    title: 'Người dùng',
    items: [
      { href: '/admin/users', label: 'Quản lý người dùng', icon: Users },
      { href: '/admin/companies', label: 'Doanh nghiệp', icon: Building2 },
    ],
  },
  {
    title: 'Nội dung',
    items: [
      { href: '/admin/jobs', label: 'Quản lý tin tuyển dụng', icon: Briefcase },
      { href: '/admin/moderation', label: 'Hàng chờ duyệt tin', icon: ClipboardCheck },
      { href: '/admin/assessment-banks', label: 'Bộ câu hỏi đánh giá', icon: BookOpenCheck },
      { href: '/admin/knowledge', label: 'Tri thức nghề nghiệp', icon: Network },
    ],
  },
  {
    title: 'Hệ thống',
    items: [
      { href: '/admin/ai-ops', label: 'Vận hành AI', icon: Cpu },
      { href: '/admin/audit-logs', label: 'Nhật ký hoạt động', icon: History },
    ],
  },
];
