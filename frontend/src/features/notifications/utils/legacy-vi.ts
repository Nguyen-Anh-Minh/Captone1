import type { AppNotification } from '../types';

/**
 * Notifications created before 2026-11-28 were stored in English ("Your CV has been analysed"…). New ones are written
 * in Vietnamese by Core. For the candidate's bell, the known old English sentences are shown in Vietnamese with the
 * SAME meaning (job title, time, status kept as stored); the stored rows are not changed. Unknown text is shown as is.
 */
const STATUS_VI: Record<string, string> = {
  SUBMITTED: 'Đã nộp', UNDER_REVIEW: 'Đang xử lý', INTERVIEW: 'Mời phỏng vấn', ACCEPTED: 'Đã nhận', REJECTED: 'Từ chối', WITHDRAWN: 'Đã rút',
  ACTIVE: 'đang hoạt động', LOCKED: 'bị khoá', PENDING: 'chờ duyệt',
};

const TITLES: Record<string, string> = {
  'Your CV has been analysed': 'CV của bạn đã được phân tích',
  'CV analysis failed': 'Phân tích CV không thành công',
  'Application updated': 'Đơn ứng tuyển có cập nhật',
  'Interview update': 'Cập nhật lịch phỏng vấn',
  'Account status changed': 'Trạng thái tài khoản thay đổi',
};

const BODIES: [RegExp, (...m: string[]) => string][] = [
  [/^"(.+)" v(\d+) is ready\.$/, (name, v) => `"${name}" phiên bản ${v} đã sẵn sàng.`],
  [/^Please check the file and upload it again\.$/, () => 'Hãy kiểm tra lại file và tải lên lần nữa.'],
  [/^Your application for "(.+)" is now ([A-Z_]+)\.$/, (job, s) => `Đơn ứng tuyển "${job}" chuyển sang: ${STATUS_VI[s] ?? s}.`],
  [/^Interview for "(.+)" on (.+) \((online|onsite)\)\.$/, (job, at, mode) => `Lịch phỏng vấn "${job}" lúc ${at} (${mode === 'online' ? 'trực tuyến' : 'trực tiếp'}).`],
  [/^Your interview for "(.+)" was moved to (.+)\.$/, (job, at) => `Lịch phỏng vấn "${job}" được dời sang ${at}.`],
  [/^Your interview for "(.+)" on (.+) was cancelled\.(?: Reason: (.+))?$/s, (job, at, why) => `Lịch phỏng vấn "${job}" lúc ${at} đã bị huỷ.${why ? ` Lý do: ${why}` : ''}`],
  [/^Your account is now ([A-Z_]+)\.$/, (s) => `Tài khoản của bạn hiện ở trạng thái: ${STATUS_VI[s] ?? s}.`],
];

export function toVietnamese(n: AppNotification): { title: string; body: string } {
  const title = TITLES[n.title] ?? n.title;
  let body = n.body;
  for (const [re, fn] of BODIES) {
    const m = n.body.match(re);
    if (m) { body = fn(...m.slice(1)); break; }
  }
  return { title, body };
}
