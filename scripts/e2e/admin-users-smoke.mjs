#!/usr/bin/env node
/**
 * Admin M1 API smoke test on a RUNNING system (MASTER PROMPT §22.4, §33 Flow F, §22.11). Node 20, no dependency.
 *
 * Creates its own test accounts only (adminsmoke.<stamp>.*@sscip.local), never edits or deletes an existing account,
 * and soft-deletes (reversible) the accounts it created at the end. Passwords are random per run; the Admin login is
 * read from the environment (never stored in the repository).
 *
 *   ADMIN_EMAIL, ADMIN_PASSWORD   required — an existing ADMIN account of the local/dev system
 *   BASE_URL                      default http://localhost:3000/api/v1
 *   OUT_DIR                       where admin-smoke-report.json is written (default .)
 *
 * Exit code 0 = every check passed, 1 = at least one failed, 2 = could not start.
 */
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BASE = (process.env.BASE_URL ?? 'http://localhost:3000/api/v1').replace(/\/$/, '');
const OUT = process.env.OUT_DIR ?? '.';
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const pass = () => `${randomBytes(9).toString('base64url')}a1`;
const results = [];

async function api(token, method, path, body) {
  const t0 = performance.now();
  const res = await fetch(`${BASE}${path}`, {
    method,
    // No cookie jar here: ask Core to return the refresh token in the body (the web gets it as an httpOnly cookie).
    headers: {
      'x-refresh-token-transport': 'body',
      ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { 'content-type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* CSV or empty */ }
  return { status: res.status, json, text, ms: Math.round(performance.now() - t0) };
}

function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
}

async function login(email, password) {
  const r = await api(null, 'POST', '/auth/login', { email, password });
  return r.status === 200 ? r.json : null;
}

async function registerStudent(tag, fullName) {
  const email = `adminsmoke.${stamp}.${tag}@sscip.local`;
  const password = pass();
  const r = await api(null, 'POST', '/auth/register', { email, password, fullName, role: 'STUDENT' });
  if (r.status !== 201) throw new Error(`register ${tag}: HTTP ${r.status} ${r.text.slice(0, 120)}`);
  // Register no longer returns an id (same answer for new and existing addresses): read it from the session token.
  // Needs REQUIRE_EMAIL_VERIFICATION=false on the Core under test (no mailbox in this script).
  const session = await login(email, password);
  if (!session) throw new Error(`register ${tag}: cannot sign in (is REQUIRE_EMAIL_VERIFICATION=false on Core?)`);
  const id = JSON.parse(Buffer.from(session.accessToken.split('.')[1], 'base64url').toString()).sub;
  return { id, email, password };
}

async function main() {
  if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
    console.error('ADMIN_EMAIL / ADMIN_PASSWORD are not set'); process.exit(2);
  }
  const adminSession = await login(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
  if (!adminSession || adminSession.role !== 'ADMIN') { console.error('Admin login failed'); process.exit(2); }
  const A = adminSession.accessToken;
  const me = await api(A, 'GET', '/auth/me');
  const adminId = me.json.id;
  const created = [];

  // ---- dashboard + list (real data, filters, sort, paging)
  const stats = await api(A, 'GET', '/admin/stats?days=30');
  check('GET /admin/stats trả các chỉ số mới', stats.status === 200 && ['totalUsers', 'admins', 'cvFailed', 'assessments', 'matches', 'period', 'jobsBySector', 'recentActivity']
    .every((k) => k in stats.json), `HTTP ${stats.status}, ${stats.ms} ms`);
  const list = await api(A, 'GET', '/admin/users?size=10&sort=email&order=asc&page=1');
  const emails = list.json?.items?.map((u) => u.email) ?? [];
  check('GET /admin/users: phân trang 10 + sắp xếp email tăng dần', list.status === 200 && emails.length <= 10
    && emails.every((e, i) => i === 0 || emails[i - 1].localeCompare(e, 'en', { sensitivity: 'base' }) <= 0), `${list.json?.total} tài khoản, ${list.ms} ms`);
  check('Danh sách không lộ mật khẩu / googleSub', list.status === 200 && list.json.items.every((u) => !('passwordHash' in u) && !('googleSub' in u)));

  // ---- RBAC: a student token is refused on Admin APIs
  const s1 = await registerStudent('s1', 'Smoke Student One');
  created.push(s1.id);
  const s1Session = await login(s1.email, s1.password);
  check('Sinh viên mới đăng nhập được', !!s1Session);
  const rbac = await api(s1Session.accessToken, 'GET', '/admin/users');
  check('RBAC: token sinh viên gọi /admin/users → 403', rbac.status === 403, `HTTP ${rbac.status}`);

  // ---- self protection and last-Admin rule (refused before any change)
  const selfLock = await api(A, 'POST', `/admin/users/${adminId}/lock`, { reason: 'smoke' });
  check('Không tự khoá chính mình → 403', selfLock.status === 403, `HTTP ${selfLock.status}`);
  const selfDel = await api(A, 'DELETE', `/admin/users/${adminId}`, {});
  check('Không tự xoá chính mình → 403', selfDel.status === 403, `HTTP ${selfDel.status}`);

  // ---- Flow F: lock → the EXISTING access token stops working on the next request
  const meBefore = await api(s1Session.accessToken, 'GET', '/auth/me');
  check('Flow F: token hợp lệ trước khi khoá', meBefore.status === 200);
  const lock = await api(A, 'POST', `/admin/users/${s1.id}/lock`, { reason: 'Kiểm thử tự động' });
  check('Khoá tài khoản → 200', lock.status === 200 && lock.json?.status === 'LOCKED', `HTTP ${lock.status}`);
  const meAfter = await api(s1Session.accessToken, 'GET', '/auth/me');
  check('Flow F: access token cũ bị từ chối ngay sau khi khoá → 401', meAfter.status === 401, `HTTP ${meAfter.status}`);
  const refreshAfter = await api(null, 'POST', '/auth/refresh', { refreshToken: s1Session.refreshToken });
  check('Flow F: refresh token cũ bị từ chối → 401', refreshAfter.status === 401, `HTTP ${refreshAfter.status}`);
  const loginLocked = await api(null, 'POST', '/auth/login', { email: s1.email, password: s1.password });
  check('Đăng nhập khi đang khoá → 403', loginLocked.status === 403, `HTTP ${loginLocked.status}`);
  const unlock = await api(A, 'POST', `/admin/users/${s1.id}/unlock`);
  check('Mở khoá → đăng nhập lại được', unlock.status === 200 && !!(await login(s1.email, s1.password)));

  // ---- optimistic concurrency
  const d1 = await api(A, 'GET', `/admin/users/${s1.id}`);
  const v = d1.json.version;
  const edit1 = await api(A, 'PATCH', `/admin/users/${s1.id}`, { fullName: 'Smoke Student Renamed', version: v });
  const edit2 = await api(A, 'PATCH', `/admin/users/${s1.id}`, { fullName: 'Stale edit', version: v });
  check('Sửa với version đúng → 200, version tăng', edit1.status === 200 && edit1.json.version === v + 1, `v${v} → v${edit1.json?.version}`);
  check('Sửa với version cũ (Admin khác vừa lưu) → 409', edit2.status === 409, `HTTP ${edit2.status}`);

  // ---- role change: the token carrying the old role stops working
  const s2 = await registerStudent('s2', 'Smoke Student Two');
  created.push(s2.id);
  const s2Session = await login(s2.email, s2.password);
  const d2 = await api(A, 'GET', `/admin/users/${s2.id}`);
  const promote = await api(A, 'PATCH', `/admin/users/${s2.id}`, { role: 'ADMIN', version: d2.json.version });
  check('Đổi vai trò Sinh viên → Quản trị viên → 200', promote.status === 200 && promote.json.role === 'ADMIN', `HTTP ${promote.status}`);
  const oldRole = await api(s2Session.accessToken, 'GET', '/auth/me');
  check('Token mang vai trò cũ bị từ chối → 401', oldRole.status === 401, `HTTP ${oldRole.status}`);
  const d2b = await api(A, 'GET', `/admin/users/${s2.id}`);
  const demote = await api(A, 'PATCH', `/admin/users/${s2.id}`, { role: 'STUDENT', version: d2b.json.version });
  check('Hạ lại về Sinh viên (còn Admin khác) → 200', demote.status === 200 && demote.json.role === 'STUDENT', `HTTP ${demote.status}`);

  // ---- create (no password; invite link) and duplicate email
  const newEmail = `adminsmoke.${stamp}.created@sscip.local`;
  const create = await api(A, 'POST', '/admin/users', { email: newEmail, fullName: 'Smoke Created', role: 'STUDENT' });
  check('Tạo người dùng → 201 + gửi liên kết đặt mật khẩu', create.status === 201 && create.json.inviteSent === true, `HTTP ${create.status}`);
  if (create.json?.id) created.push(create.json.id);
  const dup = await api(A, 'POST', '/admin/users', { email: newEmail, fullName: 'Dup', role: 'STUDENT' });
  check('Tạo trùng email → 409', dup.status === 409, `HTTP ${dup.status}`);
  const noPwLogin = await api(null, 'POST', '/auth/login', { email: newEmail, password: 'whatever123' });
  check('Tài khoản vừa tạo chưa có mật khẩu → không đăng nhập được (401)', noPwLogin.status === 401, `HTTP ${noPwLogin.status}`);
  const resetAgain = await api(A, 'POST', `/admin/users/${create.json?.id}/password-reset`);
  check('Gửi lại liên kết trong vòng 1 phút → 409 (chống spam)', resetAgain.status === 409, `HTTP ${resetAgain.status}`);

  // ---- soft delete / restore
  const del = await api(A, 'DELETE', `/admin/users/${s1.id}`, { reason: 'smoke' });
  check('Xoá mềm → 200, deleted=true', del.status === 200 && del.json.deleted === true, `HTTP ${del.status}`);
  const loginDeleted = await api(null, 'POST', '/auth/login', { email: s1.email, password: s1.password });
  check('Đăng nhập tài khoản đã xoá → 401 (như tài khoản không tồn tại)', loginDeleted.status === 401, `HTTP ${loginDeleted.status}`);
  const deletedList = await api(A, 'GET', `/admin/users?status=DELETED&q=${encodeURIComponent(s1.email)}`);
  check('Bộ lọc "Đã xoá" thấy tài khoản', deletedList.json?.items?.some((u) => u.id === s1.id));
  const activeList = await api(A, 'GET', `/admin/users?q=${encodeURIComponent(s1.email)}`);
  check('Danh sách mặc định không hiện tài khoản đã xoá', activeList.status === 200 && !activeList.json.items.some((u) => u.id === s1.id));
  const restore = await api(A, 'POST', `/admin/users/${s1.id}/restore`);
  check('Khôi phục → đăng nhập lại được', restore.status === 200 && !!(await login(s1.email, s1.password)));

  // ---- bulk limit and CSV injection
  const many = Array.from({ length: 51 }, () => crypto.randomUUID());
  const bulk = await api(A, 'POST', '/admin/users/bulk', { ids: many, action: 'UNLOCK' });
  check('Thao tác hàng loạt > 50 → 400', bulk.status === 400, `HTTP ${bulk.status}`);
  const evil = await registerStudent('csv', '=HYPERLINK("http://x")');
  created.push(evil.id);
  const csv = await api(A, 'GET', `/admin/users/export?q=${encodeURIComponent(evil.email)}`);
  check('Xuất CSV: ô bắt đầu bằng "=" bị vô hiệu hoá', csv.status === 200 && csv.text.includes(`"'=HYPERLINK(""http://x"")"`) && !/,"=HYPERLINK/.test(csv.text), `HTTP ${csv.status}`);

  // ---- audit
  const audit = await api(A, 'GET', `/admin/audit-logs?targetType=USER&targetId=${s1.id}&size=50`);
  const actions = new Set(audit.json?.items?.map((i) => i.action));
  check('Nhật ký ghi khoá/mở khoá/sửa/xoá/khôi phục', ['USER_LOCK', 'USER_UNLOCK', 'USER_UPDATE', 'USER_DELETE', 'USER_RESTORE'].every((a) => actions.has(a)), [...actions].join(','));
  const denied = await api(A, 'GET', `/admin/audit-logs?outcome=DENIED&targetId=${adminId}&size=20`);
  check('Thao tác bị từ chối (tự khoá) được ghi DENIED', denied.json?.items?.some((i) => i.action === 'USER_LOCK'));
  check('Nhật ký không chứa mật khẩu/token', !/password|token/i.test(JSON.stringify(audit.json?.items?.map((i) => i.summary) ?? [])));
  const forgot = await api(null, 'POST', '/auth/forgot-password', { email: `nobody.${stamp}@sscip.local` });
  check('Quên mật khẩu với email không tồn tại → 204 (không lộ tài khoản)', forgot.status === 204, `HTTP ${forgot.status}`);

  // ---- clean up: soft delete (reversible) only the accounts this run created
  for (const id of created) await api(A, 'DELETE', `/admin/users/${id}`, { reason: 'Dọn dữ liệu kiểm thử tự động' });

  const failed = results.filter((r) => !r.ok);
  writeFileSync(join(OUT, 'admin-smoke-report.json'), JSON.stringify({ stamp, base: BASE, passed: results.length - failed.length, failed: failed.length, results }, null, 2));
  console.log(`\n${results.length - failed.length}/${results.length} PASS · tài khoản kiểm thử (đã xoá mềm): adminsmoke.${stamp}.*@sscip.local`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((e) => { console.error('ERROR', e.message); process.exit(2); });
