/** Vietnamese labels of admin_audit_logs.action and moderation decisions (Core AdminUsersService / ModerationService). */
export const AUDIT_ACTION_LABEL: Record<string, string> = {
  USER_CREATE: 'Tạo người dùng',
  USER_UPDATE: 'Sửa thông tin người dùng',
  USER_ROLE_CHANGE: 'Đổi vai trò',
  USER_LOCK: 'Khoá tài khoản',
  USER_UNLOCK: 'Mở khoá tài khoản',
  USER_APPROVE: 'Duyệt tài khoản',
  USER_DELETE: 'Xoá tài khoản (xoá mềm)',
  USER_RESTORE: 'Khôi phục tài khoản',
  USER_PASSWORD_RESET: 'Gửi liên kết đặt lại mật khẩu',
  USER_EXPORT: 'Xuất danh sách người dùng (CSV)',
  COMPANY_APPROVE: 'Duyệt doanh nghiệp',
  COMPANY_REJECT: 'Từ chối doanh nghiệp',
  JOB_APPROVE: 'Duyệt tin tuyển dụng',
  JOB_REJECT: 'Từ chối tin tuyển dụng',
  JOB_CLOSE: 'Đóng tin tuyển dụng',
  JOB_HIDE: 'Đóng tin tuyển dụng',
  JOB_REOPEN: 'Mở lại tin tuyển dụng',
  JOB_EXPORT: 'Xuất danh sách tin (CSV)',
  COMPANY_REQUEST_INFO: 'Yêu cầu doanh nghiệp bổ sung',
  COMPANY_SUSPEND: 'Tạm ngưng doanh nghiệp',
  COMPANY_UNSUSPEND: 'Mở lại doanh nghiệp',
  CV_PARSE_RETRY: 'Cho đọc lại CV',
  AI_MODEL_REGISTER: 'Đăng ký model AI',
  AI_MODEL_RETIRE: 'Ngừng dùng model AI',
  COMPANY_MEMBER_ADD: 'Doanh nghiệp mời tài khoản HR',
  COMPANY_MEMBER_REMOVE: 'Doanh nghiệp gỡ tài khoản HR',
};

export const AUDIT_TARGET_LABEL: Record<string, string> = {
  USER: 'Người dùng', COMPANY: 'Doanh nghiệp', JOB: 'Tin tuyển dụng', KNOWLEDGE: 'Tri thức', REVIEW: 'Đánh giá', CV_VERSION: 'Phiên bản CV', AI_MODEL: 'Model AI',
};

export const AUDIT_OUTCOME_LABEL: Record<string, string> = { SUCCESS: 'Thành công', DENIED: 'Bị từ chối', FAILED: 'Lỗi' };

export function auditActionLabel(action: string): string {
  return AUDIT_ACTION_LABEL[action] ?? action;
}
