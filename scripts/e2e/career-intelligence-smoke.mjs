#!/usr/bin/env node
/**
 * Real-system smoke test of the career-intelligence features (CV parsing, OKF okf-2 matching, HR ranking, RBAC),
 * through the running website's API proxy: http://localhost:3000/api/v1 -> Core -> AI -> MySQL.
 *
 * Uses ONLY synthetic CVs (generated below) and NEW test accounts e2e.<stamp>.{a,b,c}@sscip.local, so no existing
 * account or CV is changed. The accounts it creates are printed at the end; they stay in the database.
 * HR / admin demo accounts are only read from (talent search, lists) apart from toggling the test students'
 * "discoverable" flag and one application by the test student.
 *
 * usage: node scripts/e2e/career-intelligence-smoke.mjs [baseUrl]   (exit 1 if any check FAILS)
 */
const BASE = process.argv[2] ?? 'http://localhost:3000/api/v1';
const STAMP = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const PASSWORD = 'E2e-Test@12345';
const PRIVATE = ['e2e.cv.private@example.com', '0909 000 111', 'NGUYEN VAN KIEMTHU'];  // must never leak
/** Real postings of the bundled VietJobs board (migration 0045): same id on every install. */
const JOBS = {
  doctor: '2fd74107-2dea-481b-970b-7da1252b6a26',      // Bác Sĩ Siêu Âm Tổng Quát
  backend: '11281af0-18ae-45b0-b66d-b430b9b40ed4',     // Middle Java Backend
  accountant: '5c2cafc4-4506-43f6-b851-294794a7eedb', // Nhân Viên Kế Toán Thuế
  marketing: '54b2bf02-29c4-42c9-ab1c-f596d87370a1',  // Digital Marketing
  ios: null, android: null,  // posted by hr@sscip.local below: nobody can apply to a dataset posting on SCIP
};
const results = [];
const responses = [];

function check(id, title, ok, detail) {
  results.push({ id, title, status: ok ? 'PASS' : 'FAIL', detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${title}${detail ? `  — ${detail}` : ''}`);
}

async function api(token, method, path, body, form) {
  const res = await fetch(BASE + path, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: form ?? (body ? JSON.stringify(body) : undefined),
  });
  const text = await res.text();
  responses.push({ path, text });
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
  return { status: res.status, json };
}

const login = async (email, password) => (await api(null, 'POST', '/auth/login', { email, password })).json?.accessToken;

// ---------------------------------------------------------------- synthetic CVs (minimal PDF, Helvetica, ASCII)
function pdf(rows) {
  const esc = (t) => t.replace(/[\\()]/g, (c) => `\\${c}`);
  const stream = `BT /F1 10 Tf ${rows.map(([x, y, t]) => `1 0 0 1 ${x} ${y} Tm (${esc(t)}) Tj`).join(' ')} ET`;
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`];
  let out = '%PDF-1.4\n';
  const offsets = [];
  objs.forEach((b, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${b}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, 'latin1');
}
const column = (lines, x = 40, top = 760) => lines.map((t, i) => [x, top - 15 * i, t]);
const header = [[40, 805, `${PRIVATE[2]} - ${PRIVATE[0]} - ${PRIVATE[1]}`]];
const CVS = {
  doctor: pdf([...header,                          // two columns, aligned rows (Canva-like)
    ...column(['KINH NGHIEM LAM VIEC', 'Bac si dieu tri khoa Lao khoa', 'Benh vien Da khoa Thanh pho', '06/2021 - nay',
      'Kham chua benh nguoi cao tuoi', 'Cham soc nguoi benh mac benh man tinh', 'Hoi chan lien khoa hang tuan']),
    ...column(['KY NANG', 'Lao khoa', 'Cham soc giam nhe', 'Co xuong khop', 'Ho so benh an dien tu', 'HOC VAN',
      'Dai hoc Y Duoc - Bac si da khoa 2013 - 2019'], 330)]),
  backend: pdf([...header, ...column(['KINH NGHIEM LAM VIEC', 'Backend Developer - Cong ty phan mem ABC', '01/2023 - nay',
    'Xay dung REST API bang Java Spring Boot va MySQL', 'Dong goi dich vu bang Docker', 'KY NANG',
    'Java, Spring Boot, MySQL, Docker, REST API, Git', 'HOC VAN', 'Ky su Cong nghe thong tin 2018 - 2022'])]),
  accountant: pdf([...header, ...column(['KINH NGHIEM LAM VIEC', 'Ke toan vien - Cong ty TNHH Thuong mai XYZ', '07/2023 - nay',
    'Lap bao cao tai chinh, ke toan thue, doi chieu cong no', 'KY NANG', 'Excel, MISA, Ke toan thue, Bao cao tai chinh',
    'HOC VAN', 'Cu nhan Ke toan - Dai hoc Kinh te 2019 - 2023'])]),
  marketing: pdf([...header, ...column(['KINH NGHIEM LAM VIEC', 'Nhan vien Digital Marketing - Agency Bien Xanh', '03/2024 - nay',
    'Quan ly fanpage, chay quang cao Facebook Ads, viet noi dung SEO', 'KY NANG',
    'Digital Marketing, SEO, Content Marketing, Facebook Ads, Google Analytics', 'HOC VAN', 'Cu nhan Marketing 2019 - 2023'])]),
  ios: pdf([...header, ...column(['KINH NGHIEM LAM VIEC', 'iOS Developer - Cong ty ung dung di dong', '02/2023 - nay',
    'Phat trien ung dung iOS bang Swift va SwiftUI tren Xcode', 'KY NANG', 'iOS, Swift, SwiftUI, Xcode, Git, REST API',
    'HOC VAN', 'Ky su Cong nghe thong tin 2018 - 2022'])]),
  android: pdf([...header, ...column(['KINH NGHIEM LAM VIEC', 'Android Developer - Cong ty ung dung di dong', '03/2023 - nay',
    'Phat trien ung dung Android bang Kotlin va Jetpack', 'KY NANG', 'Android, Kotlin, Java, Git, REST API, Firebase',
    'HOC VAN', 'Ky su Cong nghe thong tin 2018 - 2022'])]),
  noexp: pdf([...header, ...column(['MUC TIEU NGHE NGHIEP', 'Sinh vien moi tot nghiep, chua co kinh nghiem lam viec.',
    'Mong muon vi tri lap trinh vien backend de hoc hoi va phat trien.', 'KY NANG', 'Java, SQL, Git, OOP',
    'HOC VAN', 'Cu nhan Cong nghe thong tin 2021 - 2025', 'Do an tot nghiep: he thong quan ly thu vien'])]),
  unreadable: pdf([...header, ...column(['HANH TRINH CUA TOI', 'Lap trinh Java tai cong ty ABC tu 2022 den 2024',
    'Lam viec voi Spring Boot, MySQL va Docker trong nhieu du an', 'TRUONG LOP', 'Dai hoc Bach khoa, nganh Cong nghe thong tin',
    'NHUNG DIEU TOI BIET', 'Java Spring Boot MySQL Docker Git va lam viec nhom'])]),
};

// ---------------------------------------------------------------- helpers
async function student(tag) {
  const email = `e2e.${STAMP}.${tag}@sscip.local`;
  const reg = await api(null, 'POST', '/auth/register', { email, password: PASSWORD, fullName: `E2E Student ${tag.toUpperCase()}`, role: 'STUDENT' });
  const token = await login(email, PASSWORD);
  if (!token) throw new Error(`cannot log in new student ${email} (register ${reg.status})`);
  await api(token, 'POST', '/cvs/consent');
  const cv = await api(token, 'POST', '/cvs', { name: `E2E CV ${tag}` });
  return { email, token, cvId: cv.json?.id, id: reg.json?.id };
}

async function upload(s, name) {
  const form = new FormData();
  form.append('file', new Blob([CVS[name]], { type: 'application/pdf' }), `${name}.pdf`);
  const up = await api(s.token, 'POST', `/cvs/${s.cvId}/versions`, null, form);
  const vid = up.json?.versionId ?? up.json?.id;
  for (let i = 0; i < 60; i++) {
    const v = await api(s.token, 'GET', `/cvs/${s.cvId}/versions/${vid}`);
    const st = v.json?.parseStatus;
    if (st === 'PARSED' || st === 'FAILED') return { vid, status: st, error: v.json?.parseError };
    await new Promise((r) => setTimeout(r, 2000));
  }
  return { vid, status: 'TIMEOUT' };
}

async function match(s, vid, job) {
  for (let i = 0; i < 20; i++) {
    const m = (await api(s.token, 'GET', `/match?cvVersionId=${vid}&jobId=${job}`)).json;
    if (m?.status !== 'PROCESSING') return m;
    await new Promise((r) => setTimeout(r, 2000));
  }
  return { status: 'TIMEOUT' };
}
const items = (m) => m?.criteria?.find((c) => c.criterion === 'skills')?.items ?? [];
const crit = (m, k) => m?.criteria?.find((c) => c.criterion === k);
const brief = (m) => `~${m?.overallScore}% [${m?.scoreRange?.join('-')}] cov ${m?.evidenceCoverage} ${m?.dataSufficiency} ${m?.eligibilityStatus}`;
const bounded = (m) => m?.scoreRange && m.scoreRange[0] <= m.overallScore && m.overallScore <= m.scoreRange[1];

// ---------------------------------------------------------------- run
const hr = await login('hr@sscip.local', 'Business@12345');
const admin = await login('admin@sscip.local', 'Admin@12345');
/** A temporary test posting of the test employer, approved by the admin; closed again at the end of the run. */
async function testPosting(title, skills) {
  const catalog = (await api(hr, 'GET', '/skills')).json;
  const found = Object.fromEntries(skills.map((n) => [n, catalog?.find?.((x) => (x.canonicalName ?? x.name) === n)?.id]));
  const made = await api(hr, 'POST', '/companies/me/jobs', { title: `[E2E] ${title}`, jobType: 'JUNIOR', field: 'Công nghệ thông tin', location: 'Đà Nẵng',
    description: 'Tin kiểm thử tự động, được đóng khi kiểm thử xong.', requirements: skills.join(', '), experienceMonths: 12,
    skills: skills.map((n) => ({ skillId: found[n], requirement: n === 'Git' ? 'PREFERRED' : 'REQUIRED', minProficiency: 2 })) });
  const pending = (await api(admin, 'GET', '/admin/jobs/pending')).json;
  const row = (pending?.items ?? pending ?? []).find((j) => j.id === made.json?.id);
  const ok = await api(admin, 'PATCH', `/admin/jobs/${made.json?.id}/moderation`, { action: 'APPROVE', reason: 'E2E', ...(row?.contentHash ? { contentHash: row.contentHash } : {}) });
  check(`JOB-${skills[0]}`, 'HR đăng tin, Admin duyệt', made.status === 201 && ok.status < 300, `tạo ${made.status}, duyệt ${ok.status} ${JSON.stringify(ok.json ?? made.json)?.slice(0, 160)}`);
  return made.json?.id;
}
JOBS.ios = await testPosting('iOS Developer', ['iOS', 'Swift', 'Git']);
JOBS.android = await testPosting('Android Developer', ['Android', 'Kotlin', 'Git']);
const A = await student('a');
const B = await student('b');
const C = await student('c');
const seen = {};

for (const [name, job] of [['doctor', 'doctor'], ['backend', 'backend'], ['accountant', 'accountant'], ['marketing', 'marketing'], ['ios', 'ios'], ['android', 'android']]) {
  const up = await upload(A, name);
  check(`CV-${name}`, `CV ${name} được phân tích`, up.status === 'PARSED', up.error ?? up.status);
  if (up.status !== 'PARSED') continue;
  const m = await match(A, up.vid, JOBS[job]);
  seen[name] = { vid: up.vid, m };
  check(`M-${name}`, `Match ${name} ↔ tin ${job}: có giải thích okf-2, điểm nằm trong khoảng`,
    m?.status === 'SUCCESS' && m.okfVersion?.startsWith('okf-2.') && bounded(m), brief(m));
}

const doc = seen.doctor?.m;
if (doc) {
  const exp = crit(doc, 'experience');
  check('DOC-1', 'CV bác sĩ hai cột: đọc được kinh nghiệm có mốc thời gian (không còn 0 tháng)',
    exp?.total > 0 && exp.status !== 'UNKNOWN', exp?.reason);
  check('DOC-2', 'Kỹ năng chỉ có trong CV không được coi là đã xác minh mức (không SATISFIED)',
    items(doc).every((i) => i.status !== 'SATISFIED'), items(doc).map((i) => `${i.skill}:${i.status}`).join(', '));
  // The synthetic CV writes "Kham chua benh" in its experience, so a direct match is the correct result.
  const kcb = items(doc).find((i) => i.skill === 'Khám chữa bệnh');
  const absent = items(doc).find((i) => i.skill === 'Teamwork');
  check('DOC-3', 'Kỹ năng CV ghi rõ → khớp trực tiếp nhưng cần xác minh; kỹ năng CV không nêu → UNKNOWN (không phải "không có")',
    kcb?.matchType === 'EXACT_MATCH' && kcb.status === 'VERIFICATION_REQUIRED' && absent?.status === 'UNKNOWN',
    `Khám chữa bệnh=${kcb?.matchType}/${kcb?.status}, Teamwork=${absent?.status}`);
}
if (seen.android && seen.ios) {
  const toIos = await match(A, seen.android.vid, JOBS.ios);
  const swift = items(toIos).find((i) => i.skill === 'Swift');
  const ios = items(toIos).find((i) => i.skill === 'iOS');
  check('MOB-1', 'CV Android → tin iOS: Swift/iOS không được tính là khớp trực tiếp',
    (!swift || !['EXACT_MATCH', 'ALIAS_MATCH'].includes(swift.matchType)) && (!ios || !['EXACT_MATCH', 'ALIAS_MATCH'].includes(ios.matchType)),
    `Swift=${swift?.matchType}/${swift?.status}, iOS=${ios?.matchType}/${ios?.status}`);
  check('MOB-2', 'CV Android: điểm tin Android cao hơn tin iOS', seen.android.m.overallScore > toIos.overallScore,
    `Android ${seen.android.m.overallScore} vs iOS ${toIos.overallScore}`);
  check('MOB-3', 'CV Android → tin iOS: không REQUIREMENTS_MET', toIos.eligibilityStatus !== 'REQUIREMENTS_MET', toIos.eligibilityStatus);
}

const rec = (await api(A.token, 'GET', '/match/recommended')).json;
check('REC-1', 'Việc phù hợp: không có việc 0% hoặc REQUIREMENTS_NOT_MET trong danh sách',
  Array.isArray(rec?.items) && rec.items.every((r) => r.score > 0 && r.eligibilityStatus !== 'REQUIREMENTS_NOT_MET'),
  `${rec?.items?.length} việc; ${rec?.items?.slice(0, 3).map((r) => `${r.job?.title} ${r.score}%`).join(' | ')}`);

const upB = await upload(B, 'noexp');
const mB = upB.status === 'PARSED' ? await match(B, upB.vid, JOBS.backend) : null;
check('NOEXP-1', 'CV ghi "chưa có kinh nghiệm" → kinh nghiệm NOT_SATISFIED có căn cứ (không phải UNKNOWN)',
  crit(mB, 'experience')?.status === 'NOT_SATISFIED', crit(mB, 'experience')?.reason);
const upC = await upload(C, 'unreadable');
const mC = upC.status === 'PARSED' ? await match(C, upC.vid, JOBS.backend) : null;
check('INSUF-1', 'CV không nhận ra tiêu đề → "chưa đủ dữ liệu", không kết luận thiếu năng lực',
  mC?.dataSufficiency === 'INSUFFICIENT' && mC?.eligibilityStatus === 'INSUFFICIENT_DATA'
  && (mC?.criteria ?? []).every((c) => c.status !== 'NOT_SATISFIED'), brief(mC));

// ---------------------------------------------------------------- HR
for (const s of [A, B, C]) await api(s.token, 'PUT', '/students/me/discoverable', { discoverable: true });
const androidVid = seen.android?.vid;
const applied = androidVid ? await api(A.token, 'POST', '/applications', { jobId: JOBS.ios, cvVersionId: androidVid }) : { status: 0 };
check('APP-1', 'Sinh viên ứng tuyển tin iOS bằng CV hiện tại', [200, 201].includes(applied.status), `HTTP ${applied.status}`);

const talent = (await api(hr, 'GET', `/companies/me/jobs/${JOBS.ios}/talent`)).json;
const all = [...(talent?.items ?? []), ...(talent?.insufficientData ?? [])];
const mine = all.find((c) => c.identity?.email === A.email);
const studentView = androidVid ? await match(A, androidVid, JOBS.ios) : null;
check('HR-1', 'HR xếp hạng theo tin: có danh sách và giải thích tiêu chí', Array.isArray(talent?.items) && all.every((c) => Array.isArray(c.criteria)),
  `${talent?.items?.length} xếp hạng, ${talent?.insufficientData?.length} chưa đủ dữ liệu`);
check('HR-2', 'Student và HR thấy cùng điểm/khoảng/eligibility cho cùng CV version + tin + thuật toán',
  !!mine && mine.overallScore === studentView?.overallScore && JSON.stringify(mine.scoreRange) === JSON.stringify(studentView?.scoreRange)
  && mine.eligibilityStatus === studentView?.eligibilityStatus && mine.okfVersion === studentView?.okfVersion,
  mine ? `HR ${brief(mine)} | SV ${brief(studentView)}` : 'không tìm thấy ứng viên A trong danh sách HR');
const cRank = talent?.insufficientData?.some((c) => c.dataSufficiency === 'INSUFFICIENT');
check('HR-3', 'Ứng viên CV chưa đủ dữ liệu nằm nhóm riêng, không xếp hạng, không bị loại',
  !!cRank && !(talent?.items ?? []).some((c) => c.dataSufficiency === 'INSUFFICIENT'));
check('HR-4', 'Danh tính chỉ hiện với ứng viên đã ứng tuyển/nhận lời mời',
  !!mine?.identity && all.filter((c) => c !== mine).every((c) => c.identity === null || c.applied || c.invitation === 'ACCEPTED'));
const hr2 = await login('hr2@sscip.local', 'Business@12345');
const cross = await api(hr2, 'GET', `/companies/me/jobs/${JOBS.ios}/talent`);
check('SEC-1', 'HR công ty khác không xem được ứng viên của tin công ty này', [403, 404].includes(cross.status), `HTTP ${cross.status}`);

// ---------------------------------------------------------------- Admin / RBAC
check('ADM-1', 'Admin xem thống kê', (await api(admin, 'GET', '/admin/stats')).status === 200);
check('ADM-2', 'Admin xem danh sách người dùng', (await api(admin, 'GET', '/admin/users?role=STUDENT')).status === 200);
check('SEC-2', 'Sinh viên không gọi được API admin', (await api(A.token, 'GET', '/admin/users')).status === 403);
check('SEC-3', 'HR không gọi được API admin', (await api(hr, 'GET', '/admin/users')).status === 403);
check('SEC-4', 'Không có token → 401', (await api(null, 'GET', '/match/recommended')).status === 401);

const java = (await api(null, 'GET', '/jobs?q=Java')).json;
check('SEARCH-1', 'Tìm "Java" có kết quả (chỉ mục không bỏ từ dừng)', java?.total > 0, `${java?.total} tin`);

// ---------------------------------------------------------------- privacy
const leaks = responses.filter((r) => !r.path.startsWith('/cvs/') && PRIVATE.some((p) => r.text.includes(p))).map((r) => r.path);
check('PII-1', 'Email/SĐT/họ tên trong phần đầu CV không xuất hiện trong API match, recommended, talent',
  leaks.length === 0, leaks.join(', '));

for (const id of [JOBS.ios, JOBS.android]) await api(hr, 'POST', `/companies/me/jobs/${id}/close`);
const open = (await api(null, 'GET', '/jobs?q=E2E&origin=PLATFORM')).json;
check('CLEAN-1', 'Tin kiểm thử đã đóng, không còn trên trang việc làm', !(open?.items ?? []).some((j) => j.title.startsWith('[E2E]')));

console.log(`\nTest accounts created: ${[A, B, C].map((s) => s.email).join(', ')}`);
const failed = results.filter((r) => r.status === 'FAIL').length;
console.log(`${results.length - failed}/${results.length} PASS`);
process.exit(failed ? 1 : 0);
