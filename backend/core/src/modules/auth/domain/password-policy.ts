import { registerDecorator, type ValidationArguments, type ValidationOptions } from 'class-validator';

/**
 * Password rule for registration and every password reset (audit item 8). Length 8–72 (bcrypt reads at most 72
 * bytes), at least one letter and one digit, not one of the most common passwords, and not containing the local part
 * of the account's e-mail. No forced symbols or rotation: length and the blocklist matter more (NIST SP 800-63B §5.1.1).
 */
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;

/** The most used passwords that still pass the letter + digit rule (lower case). */
const COMMON = new Set([
  'password1', 'password123', 'passw0rd', 'abc12345', 'abcd1234', 'qwerty123', 'qwerty12', 'iloveyou1', 'admin123',
  'admin1234', 'welcome1', 'welcome123', 'letmein1', 'matkhau1', 'matkhau123', 'a1234567', 'aa123456', 'abc123456',
  '1qaz2wsx', 'zaq12wsx', 'q1w2e3r4', '1q2w3e4r', 'asdf1234', 'test1234', 'user1234', 'p@ssw0rd', 'football1',
  'baseball1', 'sunshine1', 'princess1', 'monkey123', 'dragon123', 'master123', 'hello123', 'trustno1', 'vietnam123',
]);

export type PasswordProblem = 'TOO_SHORT' | 'TOO_LONG' | 'NO_LETTER' | 'NO_DIGIT' | 'TOO_COMMON' | 'CONTAINS_EMAIL';

export const PASSWORD_MESSAGES: Record<PasswordProblem, string> = {
  TOO_SHORT: `Mật khẩu phải có ít nhất ${PASSWORD_MIN} ký tự.`,
  TOO_LONG: `Mật khẩu tối đa ${PASSWORD_MAX} ký tự.`,
  NO_LETTER: 'Mật khẩu phải có ít nhất một chữ cái.',
  NO_DIGIT: 'Mật khẩu phải có ít nhất một chữ số.',
  TOO_COMMON: 'Mật khẩu này quá phổ biến, dễ bị đoán. Hãy chọn mật khẩu khác.',
  CONTAINS_EMAIL: 'Mật khẩu không được chứa phần tên trong địa chỉ email.',
};

/** First problem found, or null when the password is acceptable. */
export function passwordProblem(password: string, email?: string | null): PasswordProblem | null {
  if (password.length < PASSWORD_MIN) return 'TOO_SHORT';
  if (Buffer.byteLength(password, 'utf8') > PASSWORD_MAX) return 'TOO_LONG';
  if (!/\p{L}/u.test(password)) return 'NO_LETTER';
  if (!/\d/.test(password)) return 'NO_DIGIT';
  if (COMMON.has(password.toLowerCase())) return 'TOO_COMMON';
  const local = email?.split('@')[0]?.trim().toLowerCase() ?? '';
  if (local.length >= 4 && password.toLowerCase().includes(local)) return 'CONTAINS_EMAIL';
  return null;
}

/** DTO decorator: checks the rule above, reading `email` from the same DTO when it has one. */
export function IsAcceptablePassword(options?: ValidationOptions) {
  return (target: object, propertyName: string) => registerDecorator({
    name: 'isAcceptablePassword',
    target: target.constructor,
    propertyName,
    options,
    validator: {
      validate(value: unknown, args: ValidationArguments) {
        if (typeof value !== 'string') return false;
        const email = (args.object as { email?: unknown }).email;
        return passwordProblem(value, typeof email === 'string' ? email : null) === null;
      },
      defaultMessage(args: ValidationArguments) {
        if (typeof args.value !== 'string') return 'Mật khẩu không hợp lệ.';
        const email = (args.object as { email?: unknown }).email;
        const problem = passwordProblem(args.value, typeof email === 'string' ? email : null);
        return problem ? PASSWORD_MESSAGES[problem] : 'Mật khẩu không hợp lệ.';
      },
    },
  });
}
