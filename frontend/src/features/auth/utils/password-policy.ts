/**
 * Same password rule as Core (backend/core/src/modules/auth/domain/password-policy.ts, audit item 8), checked in the
 * browser first so the user sees the reason before submitting. Core still checks it: this copy is only for speed.
 */
export const PASSWORD_HINT = 'Ít nhất 8 ký tự, có cả chữ và số';

const COMMON = new Set([
  'password1', 'password123', 'passw0rd', 'abc12345', 'abcd1234', 'qwerty123', 'qwerty12', 'iloveyou1', 'admin123',
  'admin1234', 'welcome1', 'welcome123', 'letmein1', 'matkhau1', 'matkhau123', 'a1234567', 'aa123456', 'abc123456',
  '1qaz2wsx', 'zaq12wsx', 'q1w2e3r4', '1q2w3e4r', 'asdf1234', 'test1234', 'user1234', 'p@ssw0rd', 'football1',
  'baseball1', 'sunshine1', 'princess1', 'monkey123', 'dragon123', 'master123', 'hello123', 'trustno1', 'vietnam123',
]);

/** The message to show, or null when the password is acceptable. */
export function passwordError(password: string, email?: string): string | null {
  if (password.length < 8) return 'Mật khẩu phải có ít nhất 8 ký tự.';
  if (new TextEncoder().encode(password).length > 72) return 'Mật khẩu tối đa 72 ký tự.';
  if (!/\p{L}/u.test(password)) return 'Mật khẩu phải có ít nhất một chữ cái.';
  if (!/\d/.test(password)) return 'Mật khẩu phải có ít nhất một chữ số.';
  if (COMMON.has(password.toLowerCase())) return 'Mật khẩu này quá phổ biến, dễ bị đoán. Hãy chọn mật khẩu khác.';
  const local = email?.split('@')[0]?.trim().toLowerCase() ?? '';
  if (local.length >= 4 && password.toLowerCase().includes(local)) return 'Mật khẩu không được chứa phần tên trong địa chỉ email.';
  return null;
}
