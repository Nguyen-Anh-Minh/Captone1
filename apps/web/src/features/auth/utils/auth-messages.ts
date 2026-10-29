import { ApiError } from '@/types/api';

/** Core auth messages (auth.service.ts) -> what the user should read. */
const MESSAGES: Record<string, string> = {
  'Invalid email or password': 'Email hoặc mật khẩu không đúng.',
  'Account is locked': 'Tài khoản đã bị khoá. Vui lòng liên hệ quản trị viên.',
  'Account is waiting for approval': 'Tài khoản nhà tuyển dụng đang chờ quản trị viên duyệt.',
  'Email already registered': 'Email này đã được đăng ký.',
};

export function authErrorMessage(error: Error): string {
  if (error instanceof ApiError) return MESSAGES[error.message] ?? error.message;
  return 'Không kết nối được máy chủ, vui lòng thử lại.';
}
