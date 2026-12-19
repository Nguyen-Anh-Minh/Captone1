export const EMAIL_NOT_VERIFIED = 'Email chưa được xác minh. Nhập mã 6 chữ số đã gửi về email để kích hoạt tài khoản.';

export function authErrorMessage(error: unknown): string {
  if (!error) return '';

  const errObj = error as { status?: number; code?: string; message?: string };
  const status = typeof errObj.status === 'number' ? errObj.status : null;
  const message = typeof errObj.message === 'string' ? errObj.message : '';
  const code = typeof errObj.code === 'string' ? errObj.code : '';

  // 1. Conflict: Email already registered
  if (
    status === 409 ||
    code === 'CONFLICT' ||
    message.toLowerCase().includes('already registered') ||
    message.toLowerCase().includes('email already')
  ) {
    return 'Email này đã được đăng ký trên hệ thống. Vui lòng chọn email khác hoặc đăng nhập.';
  }

  // 2. Unauthorized: Invalid credentials
  if (
    status === 401 ||
    code === 'UNAUTHORIZED' ||
    message.toLowerCase().includes('invalid email or password') ||
    message.toLowerCase().includes('unauthorized')
  ) {
    return 'Tên đăng nhập (email) hoặc mật khẩu không chính xác. Vui lòng thử lại.';
  }

  // 3. Forbidden: not verified, waiting for approval or locked (each has its own message)
  if (message.toLowerCase().includes('not verified')) {
    return EMAIL_NOT_VERIFIED;
  }
  if (message.toLowerCase().includes('waiting for approval')) {
    return 'Tài khoản nhà tuyển dụng đang chờ quản trị viên phê duyệt.';
  }
  if (message.toLowerCase().includes('locked')) {
    return 'Tài khoản đã bị khoá. Vui lòng liên hệ quản trị viên.';
  }
  if (status === 403) {
    return 'Tài khoản chưa thể đăng nhập. Vui lòng liên hệ quản trị viên.';
  }

  // 4. Bad request (Validation errors)
  if (status === 400) {
    if (message.toLowerCase().includes('email must be an email')) {
      return 'Định dạng email không hợp lệ (ví dụ: ban@gmail.com).';
    }
    if (message.toLowerCase().includes('longer than or equal to 8')) {
      return 'Mật khẩu phải chứa ít nhất 8 ký tự.';
    }
    if (message.startsWith('Mật khẩu')) return message; // Core's password rule already speaks Vietnamese
    return `Dữ liệu không hợp lệ: ${message}`;
  }

  // 5. If message exists and not generic network failure
  if (message && !message.toLowerCase().includes('failed to fetch')) {
    return message;
  }

  return 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng và thử lại.';
}
