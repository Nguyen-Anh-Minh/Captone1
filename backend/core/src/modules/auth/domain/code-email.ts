import type { AuthTokenPurpose } from '../entities/auth-token.entity';

export interface CodeEmailInput { to: string; name: string; code: string; link: string; purpose: AuthTokenPurpose }

const COPY: Record<AuthTokenPurpose, { subject: string; lead: string; action: string; ignore: string }> = {
  EMAIL_VERIFY: {
    subject: 'Mã xác minh tài khoản Smart Career',
    lead: 'Nhập mã sau để xác minh email và kích hoạt tài khoản của bạn:',
    action: 'Hoặc bấm vào liên kết (hiệu lực 24 giờ):',
    ignore: 'Nếu bạn không đăng ký tài khoản, hãy bỏ qua email này.',
  },
  PASSWORD_RESET: {
    subject: 'Mã đặt lại mật khẩu Smart Career',
    lead: 'Nhập mã sau để đặt mật khẩu mới:',
    action: 'Hoặc bấm vào liên kết (hiệu lực 1 giờ, dùng một lần):',
    ignore: 'Nếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này; mật khẩu hiện tại vẫn giữ nguyên.',
  },
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** E-mail with the 6-digit code (valid 15 minutes, 5 tries) and the link, as text and simple inline-styled HTML. */
export function codeEmail({ to, name, code, link, purpose }: CodeEmailInput) {
  const c = COPY[purpose];
  const text = `Chào ${name},\n\n${c.lead}\n\n    ${code}\n\nMã có hiệu lực 15 phút, nhập sai tối đa 5 lần. Không chia sẻ mã này với bất kỳ ai.\n\n` +
    `${c.action}\n${link}\n\n${c.ignore}\n\nSmart Career`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:0 auto;color:#1f2a44">
<h2 style="color:#153178;margin:0 0 16px">Smart Career</h2>
<p>Chào ${esc(name)},</p><p>${c.lead}</p>
<p style="font-size:32px;font-weight:bold;letter-spacing:8px;background:#eef3ff;color:#153178;text-align:center;padding:16px;border-radius:10px">${code}</p>
<p style="font-size:13px;color:#5b6478">Mã có hiệu lực 15 phút, nhập sai tối đa 5 lần. Không chia sẻ mã này với bất kỳ ai.</p>
<p style="font-size:13px">${c.action} <a href="${esc(link)}" style="color:#153178">${esc(link)}</a></p>
<p style="font-size:12px;color:#8a93a6">${c.ignore}</p></div>`;
  return { to, subject: c.subject, text, html };
}

export interface AccountExistsInput { to: string; name: string; loginUrl: string; resetUrl: string }

/**
 * Sent instead of an error when someone registers with an address that already has a verified account (audit item 2):
 * the register endpoint answers the same way for every address, and only the mailbox owner learns that it exists.
 */
export function accountExistsEmail({ to, name, loginUrl, resetUrl }: AccountExistsInput) {
  const subject = 'Email của bạn đã có tài khoản Smart Career';
  const lead = 'Ai đó (có thể là bạn) vừa đăng ký tài khoản mới bằng email này, nhưng email đã có tài khoản nên không tạo thêm.';
  const ignore = 'Nếu không phải bạn, hãy bỏ qua email này; tài khoản của bạn không thay đổi gì.';
  const text = `Chào ${name},\n\n${lead}\n\nĐăng nhập: ${loginUrl}\nQuên mật khẩu: ${resetUrl}\n\n${ignore}\n\nSmart Career`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:0 auto;color:#1f2a44">
<h2 style="color:#153178;margin:0 0 16px">Smart Career</h2>
<p>Chào ${esc(name)},</p><p>${lead}</p>
<p style="font-size:14px"><a href="${esc(loginUrl)}" style="color:#153178;font-weight:bold">Đăng nhập</a> ·
<a href="${esc(resetUrl)}" style="color:#153178">Quên mật khẩu</a></p>
<p style="font-size:12px;color:#8a93a6">${ignore}</p></div>`;
  return { to, subject, text, html };
}
