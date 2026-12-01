#!/usr/bin/env node
/**
 * TC-CV-CONCURRENT-001 — Concurrent upload of 10 CV files (concurrency, integration, E2E, basic performance, integrity).
 * Read-only towards the product code: it only calls the public API of the running website
 * (http://localhost:3000/api/v1 → Core → RabbitMQ → AI → MySQL / MinIO). Runner: Node 20 (fetch, FormData), no package.
 *
 *  Scenario A — one NEW test student, one CV container, 10 versions uploaded at the same time (Promise.allSettled).
 *  Scenario B — 10 NEW test students, one CV each, all uploaded at the same time.
 *
 * Nothing is deleted. Test accounts cvperf.<stamp>.{a,b01..b10}@sscip.local stay in the database (listed in the report).
 * Report = no file names, no CV content, no personal data: CVs are CV-01..CV-10 + size + sha256 prefix. The mapping to
 * the real file names is written to cv-map.local.json next to the report and must not be committed.
 *
 * env: CV_DIR (required)  OUT_DIR (default ./cvperf-out)  BASE_URL (default http://localhost:3000/api/v1)
 *      POLL_TIMEOUT_S (300)  POLL_INTERVAL_MS (1000)  ADMIN_EMAIL / ADMIN_PASSWORD (optional: queue depth sampling)
 *      SCENARIOS (default "A,B")  CV_INCLUDE_IMAGES=1 (also take .png/.jpg files)
 * usage: node scripts/e2e/cv-upload-concurrent.mjs     (exit 1 = FAIL, 2 = BLOCKED, 0 = PASS / PARTIALLY VERIFIED)
 */
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { performance } from 'node:perf_hooks';

const BASE = process.env.BASE_URL ?? process.argv[2] ?? 'http://localhost:3000/api/v1';
const CV_DIR = process.env.CV_DIR;
const OUT_DIR = process.env.OUT_DIR ?? './cvperf-out';
const POLL_TIMEOUT_MS = Number(process.env.POLL_TIMEOUT_S ?? 300) * 1000;
const POLL_INTERVAL_MS = Number(process.env.POLL_INTERVAL_MS ?? 1000);
const SCENARIOS = (process.env.SCENARIOS ?? 'A,B').split(',').map((s) => s.trim().toUpperCase());
const STAMP = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const PASSWORD = `Cvp-${randomBytes(9).toString('base64url')}!9`; // per run, never written anywhere
const TYPES = { '.pdf': 'application/pdf', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };
const TERMINAL = new Set(['PARSED', 'FAILED']);

const log = (...a) => console.log(new Date().toISOString().slice(11, 23), ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (b) => createHash('sha256').update(b).digest('hex');
const scrub = (s) => String(s ?? '').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '<email>').replace(/\+?\d[\d .-]{7,}\d/g, '<phone>').slice(0, 300);

async function api(token, method, path, { json, form } = {}) {
  const t0 = performance.now();
  try {
    const res = await fetch(BASE + path, {
      method,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(json ? { 'Content-Type': 'application/json' } : {}) },
      body: form ?? (json ? JSON.stringify(json) : undefined),
    });
    const text = await res.text();
    let body = null;
    try { body = text ? JSON.parse(text) : null; } catch { body = text; }
    return { status: res.status, ms: performance.now() - t0, body };
  } catch (e) {
    return { status: 0, ms: performance.now() - t0, body: null, error: e.cause?.code ?? e.message };
  }
}

/** Same signature rules as Core cv-file-policy (read-only copy for the dataset check; the server stays the judge). */
function predictType(buf, ext) {
  const isPdf = buf.subarray(0, 1024).includes(Buffer.from('%PDF-'));
  const isZip = buf[0] === 0x50 && buf[1] === 0x4b;
  const isJpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng = buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const actual = isPdf ? 'application/pdf' : isZip ? 'zip/docx' : isJpg ? 'image/jpeg' : isPng ? 'image/png' : 'unknown';
  const ok = (isPdf && ext === '.pdf') || (isZip && ext === '.docx') || (isJpg && ['.jpg', '.jpeg'].includes(ext)) || (isPng && ext === '.png');
  return { actual, matchesExtension: ok };
}

async function dataset() {
  const names = (await readdir(CV_DIR)).sort((a, b) => a.localeCompare(b));
  const allowed = new Set(['.pdf', '.docx', ...(process.env.CV_INCLUDE_IMAGES === '1' ? ['.png', '.jpg', '.jpeg'] : [])]);
  const files = [];
  const skipped = [];
  for (const name of names) {
    const ext = extname(name).toLowerCase();
    if (!allowed.has(ext)) { skipped.push({ ext: ext || '(none)', reason: TYPES[ext] ? 'image not selected (CV_INCLUDE_IMAGES≠1)' : 'not a CV upload type' }); continue; }
    const buf = await readFile(join(CV_DIR, name));
    const { size } = await stat(join(CV_DIR, name));
    files.push({ name, ext, buf, size, sha256: sha(buf), declaredMime: TYPES[ext], ...predictType(buf, ext) });
  }
  const chosen = files.slice(0, 10).map((f, i) => ({ ...f, id: `CV-${String(i + 1).padStart(2, '0')}` }));
  const dupHashes = chosen.length - new Set(chosen.map((f) => f.sha256)).size;
  return { chosen, skipped, totalCandidates: files.length, dupHashes };
}

async function newStudent(tag) {
  const email = `cvperf.${STAMP}.${tag}@sscip.local`;
  const reg = await api(null, 'POST', '/auth/register', { json: { email, password: PASSWORD, fullName: `CV Perf ${tag.toUpperCase()}`, role: 'STUDENT' } });
  if (![200, 201].includes(reg.status)) throw new Error(`register ${tag}: HTTP ${reg.status} ${scrub(JSON.stringify(reg.body))}`);
  const login = await api(null, 'POST', '/auth/login', { json: { email, password: PASSWORD } });
  if (login.status !== 200) throw new Error(`login ${tag}: HTTP ${login.status}`);
  const token = login.body.accessToken;
  const sub = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).sub;
  const consent = await api(token, 'POST', '/cvs/consent');
  if (consent.status !== 204) throw new Error(`consent ${tag}: HTTP ${consent.status}`);
  const cv = await api(token, 'POST', '/cvs', { json: { name: `Perf ${tag}` } });
  if (![200, 201].includes(cv.status)) throw new Error(`create CV ${tag}: HTTP ${cv.status}`);
  return { tag, email, token, studentId: sub, cvId: cv.body.id };
}

/** Fire every upload at once; each request carries exactly one file. */
async function uploadAll(pairs) {
  const started = Date.now();
  const settled = await Promise.allSettled(pairs.map(async ({ student, file }, i) => {
    const form = new FormData();
    form.append('file', new Blob([file.buf], { type: file.declaredMime }), `${file.id}${file.ext}`); // no real file name sent
    const startedAt = new Date().toISOString();
    const r = await api(student.token, 'POST', `/cvs/${student.cvId}/versions`, { form });
    return {
      requestId: `REQ-${String(i + 1).padStart(2, '0')}`, cv: file.id, owner: student.tag, sizeBytes: file.size, sha256: file.sha256.slice(0, 12),
      startedAt, endedAt: new Date().toISOString(), uploadMs: Math.round(r.ms), http: r.status,
      versionId: r.body?.versionId ?? null, versionNo: r.body?.versionNo ?? null, responseStatus: r.body?.parseStatus ?? null,
      error: r.status >= 300 || r.status === 0 ? scrub(r.error ?? r.body?.message ?? JSON.stringify(r.body)) : null,
      expectedRejection: !file.matchesExtension, _student: student, _file: file,
    };
  }));
  return { started, rows: settled.map((s, i) => (s.status === 'fulfilled' ? s.value : {
    requestId: `REQ-${String(i + 1).padStart(2, '0')}`, cv: pairs[i].file.id, http: 0, error: scrub(s.reason?.message), _student: pairs[i].student, _file: pairs[i].file,
  })) };
}

async function sampleQueues(admin, stopFlag, samples) {
  while (!stopFlag.stop) {
    const r = await api(admin, 'GET', '/admin/queues');
    if (r.status === 200 && Array.isArray(r.body)) samples.push({ at: new Date().toISOString(), queues: r.body });
    await sleep(2000);
  }
}

/** Poll until PARSED / FAILED or timeout; AI time = server parsed_at − uploaded_at (not the poll interval). */
async function pollAll(rows) {
  const pending = rows.filter((r) => r.versionId);
  const deadline = Date.now() + POLL_TIMEOUT_MS;
  while (pending.some((r) => !TERMINAL.has(r.finalStatus)) && Date.now() < deadline) {
    await Promise.all(pending.filter((r) => !TERMINAL.has(r.finalStatus)).map(async (r) => {
      const v = await api(r._student.token, 'GET', `/cvs/${r._student.cvId}/versions/${r.versionId}`);
      if (v.status !== 200) { r.pollErrors = (r.pollErrors ?? 0) + 1; return; }
      r.finalStatus = v.body.parseStatus;
      if (TERMINAL.has(v.body.parseStatus)) {
        r.observedDoneAt = new Date().toISOString();
        r.serverUploadedAt = v.body.uploadedAt;
        r.serverParsedAt = v.body.parsedAt;
        r.aiMs = v.body.parsedAt ? new Date(v.body.parsedAt) - new Date(v.body.uploadedAt) : null;
        r.serverChecksumOk = v.body.checksum === r._file.sha256;
        r.storedSizeOk = Number(v.body.fileSize) === r._file.size;
        r.parseError = v.body.parseError ? scrub(v.body.parseError) : null;
        r.atsScore = v.body.atsScore ?? null;
      }
    }));
    await sleep(POLL_INTERVAL_MS);
  }
  for (const r of pending) if (!TERMINAL.has(r.finalStatus)) r.finalStatus = `TIMEOUT(${r.finalStatus ?? 'unknown'})`;
  await Promise.all(pending.filter((r) => r.finalStatus === 'PARSED').map(async (r) => {
    const s = await api(r._student.token, 'GET', `/cvs/${r._student.cvId}/versions/${r.versionId}/extracted-skills`);
    r.skillCount = s.status === 200 ? (Array.isArray(s.body) ? s.body.length : (s.body?.skills?.length ?? s.body?.items?.length ?? null)) : null;
  }));
}

function stats(values) {
  const v = values.filter((x) => typeof x === 'number').sort((a, b) => a - b);
  if (!v.length) return null;
  const median = v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
  return { n: v.length, min: v[0], max: v.at(-1), avg: Math.round(v.reduce((a, b) => a + b, 0) / v.length), median: Math.round(median) };
}

async function integrityA(student, rows) {
  const list = await api(student.token, 'GET', '/cvs');
  const versions = (list.body ?? []).flatMap((c) => c.versions ?? []);
  const accepted = rows.filter((r) => r.versionId);
  const nos = versions.map((v) => v.versionNo);
  return {
    activeCvs: (list.body ?? []).length,
    versionsStored: versions.length,
    acceptedRequests: accepted.length,
    versionCountMatches: versions.length === accepted.length,
    versionNumbersUnique: new Set(nos).size === nos.length,
    everyStoredVersionIsAnUpload: versions.every((v) => accepted.some((r) => r.versionId === v.id)),
    checksumsMatchFiles: accepted.every((r) => r.serverChecksumOk !== false),
    duplicateChecksumsStored: versions.length - new Set(versions.map((v) => v.checksum)).size,
  };
}

async function integrityB(students, rows) {
  const checks = [];
  for (const [i, s] of students.entries()) {
    const other = students[(i + 1) % students.length];
    const mine = rows.find((r) => r._student === s);
    const theirs = rows.find((r) => r._student === other);
    const list = await api(s.token, 'GET', '/cvs');
    const versions = (list.body ?? []).flatMap((c) => c.versions ?? []);
    const cross = theirs?.versionId ? await api(s.token, 'GET', `/cvs/${other.cvId}/versions/${theirs.versionId}`) : null;
    checks.push({
      owner: s.tag,
      ownVersions: versions.length,
      ownVersionIsOwnFile: !mine?.versionId || (versions.length === 1 && versions[0].id === mine.versionId && versions[0].checksum === mine._file.sha256),
      crossUserReadBlocked: cross ? [403, 404].includes(cross.status) : null,
      crossUserHttp: cross?.status ?? null,
    });
  }
  return checks;
}

async function matching(students, rows) {
  const started = performance.now();
  const res = await Promise.allSettled(students.map(async (s) => {
    const r = await api(s.token, 'GET', '/match/recommended');
    const mine = rows.find((x) => x._student === s);
    return {
      owner: s.tag, http: r.status, ms: Math.round(r.ms), items: r.body?.items?.length ?? null,
      usesOwnCv: mine?.finalStatus === 'PARSED' ? r.body?.cvVersionId === mine.versionId : null,
      sectors: r.body?.sectors ?? null,
    };
  }));
  return { wallMs: Math.round(performance.now() - started), rows: res.map((x) => (x.status === 'fulfilled' ? x.value : { http: 0, error: scrub(x.reason?.message) })) };
}

const publicRow = ({ _student, _file, ...r }) => r;

async function runScenario(name, pairs, students, admin) {
  log(`Scenario ${name}: ${pairs.length} uploads at once`);
  const samples = [];
  const flag = { stop: false };
  const sampler = admin ? sampleQueues(admin, flag, samples) : null;
  const t0 = performance.now();
  const { rows } = await uploadAll(pairs);
  const uploadWallMs = Math.round(performance.now() - t0);
  log(`Scenario ${name}: HTTP ${rows.map((r) => r.http).join(' ')} in ${uploadWallMs} ms; polling…`);
  await pollAll(rows);
  const totalMs = Math.round(performance.now() - t0);
  flag.stop = true;
  await sampler;
  const integrity = name === 'A' ? await integrityA(students[0], rows) : await integrityB(students, rows);
  const match = name === 'B' ? await matching(students, rows) : null;
  const maxDepth = {};
  for (const s of samples) for (const q of s.queues) maxDepth[q.queue] = Math.max(maxDepth[q.queue] ?? 0, Number(q.ready ?? 0));
  return {
    scenario: name, uploadWallMs, totalProcessingMs: totalMs, rows: rows.map(publicRow), integrity, matching: match,
    queue: admin ? { samples: samples.length, maxReady: maxDepth, finalDead: samples.at(-1)?.queues?.map((q) => ({ queue: q.queue, dead: q.dead })) ?? [] } : 'not sampled (ADMIN_EMAIL/ADMIN_PASSWORD not set)',
    metrics: {
      totalRequests: rows.length,
      accepted: rows.filter((r) => r.versionId).length,
      failedUploads: rows.filter((r) => !r.versionId && !r.expectedRejection).length,
      expectedRejections: rows.filter((r) => !r.versionId && r.expectedRejection && [415, 400].includes(r.http)).length,
      unexpected5xx: rows.filter((r) => r.http >= 500).length,
      aiCompleted: rows.filter((r) => r.finalStatus === 'PARSED').length,
      aiFailed: rows.filter((r) => r.finalStatus === 'FAILED').length,
      aiPending: rows.filter((r) => String(r.finalStatus ?? '').startsWith('TIMEOUT')).length,
      uploadMs: stats(rows.map((r) => r.uploadMs)),
      aiMs: stats(rows.map((r) => r.aiMs)),
    },
  };
}

function verdict(sc) {
  const m = sc.metrics;
  const problems = [];
  const validFiles = sc.rows.filter((r) => !r.expectedRejection).length;
  if (m.unexpected5xx) problems.push(`${m.unexpected5xx} HTTP 5xx`);
  if (m.failedUploads) problems.push(`${m.failedUploads} upload hợp lệ bị lỗi`);
  if (sc.rows.some((r) => r.expectedRejection && r.versionId)) problems.push('file sai định dạng lại được nhận');
  if (m.aiFailed) problems.push(`${m.aiFailed} CV xử lý FAILED`);
  if (sc.scenario === 'A') {
    const i = sc.integrity;
    if (!i.versionCountMatches || !i.versionNumbersUnique || !i.everyStoredVersionIsAnUpload || !i.checksumsMatchFiles || i.activeCvs !== 1) problems.push('toàn vẹn dữ liệu A');
  } else {
    if (sc.integrity.some((c) => !c.ownVersionIsOwnFile)) problems.push('CV gán nhầm người dùng');
    if (sc.integrity.some((c) => c.crossUserReadBlocked === false)) problems.push('đọc được CV của người khác');
    if (sc.matching?.rows.some((r) => r.http !== 200 || r.usesOwnCv === false)) problems.push('matching sai / lỗi');
  }
  if (problems.length) return { status: 'FAIL', problems };
  if (m.aiPending || m.accepted < validFiles) return { status: 'PARTIALLY VERIFIED', problems: [`${m.aiPending} CV chưa xong trong thời gian chờ`] };
  return { status: 'PASS', problems: [] };
}

function markdown(report) {
  const L = [];
  L.push(`# TC-CV-CONCURRENT-001 — báo cáo chạy ${report.runAt}`, '', `Base URL: \`${report.baseUrl}\` · Kết luận chung: **${report.finalStatus}**`, '');
  L.push('## Bộ dữ liệu', '', `Ứng viên trong thư mục: ${report.dataset.totalCandidates} file loại CV; chọn ${report.dataset.files.length}. Bỏ qua: ${report.dataset.skipped.map((s) => `${s.ext} (${s.reason})`).join(', ') || 'không'}. Trùng mã băm: ${report.dataset.dupHashes}.`, '');
  L.push('| CV | Đuôi | MIME khai báo | Nội dung thực | Khớp quy tắc | Kích thước | SHA-256 (12) |', '|---|---|---|---|---|---|---|');
  for (const f of report.dataset.files) L.push(`| ${f.id} | ${f.ext} | ${f.declaredMime} | ${f.actual} | ${f.matchesExtension ? 'có' : '**không**'} | ${(f.size / 1024).toFixed(1)} KB | ${f.sha256} |`);
  for (const sc of report.scenarios) {
    L.push('', `## Kịch bản ${sc.scenario} — ${sc.scenario === 'A' ? '1 sinh viên, 10 file cùng lúc vào cùng 1 CV' : '10 sinh viên, mỗi người 1 file cùng lúc'}`, '', `Kết quả: **${sc.verdict.status}**${sc.verdict.problems.length ? ` — ${sc.verdict.problems.join('; ')}` : ''}`, '');
    L.push('| CV | Người | Upload | HTTP | Upload (ms) | Trạng thái AI | AI xử lý (ms, server) | Kỹ năng | Kết quả |', '|---|---|---|---|---|---|---|---|---|');
    for (const r of sc.rows) {
      const result = r.versionId ? (r.finalStatus === 'PARSED' && r.serverChecksumOk ? 'OK' : r.finalStatus) : r.expectedRejection ? 'EXPECTED REJECTION' : 'LỖI';
      L.push(`| ${r.cv} | ${r.owner} | ${r.versionId ? 'nhận' : 'từ chối'} | ${r.http} | ${r.uploadMs ?? '—'} | ${r.finalStatus ?? '—'} | ${r.aiMs ?? '—'} | ${r.skillCount ?? '—'} | ${result}${r.error ? ` (${r.error})` : ''}${r.parseError ? ` (${r.parseError})` : ''} |`);
    }
    const m = sc.metrics;
    L.push('', `- Yêu cầu: ${m.totalRequests} · nhận: ${m.accepted} · lỗi upload: ${m.failedUploads} · từ chối đúng quy định: ${m.expectedRejections} · HTTP 5xx: ${m.unexpected5xx}`);
    L.push(`- AI: hoàn tất ${m.aiCompleted} · thất bại ${m.aiFailed} · chưa xong ${m.aiPending}`);
    L.push(`- Thời gian upload (ms): ${m.uploadMs ? `min ${m.uploadMs.min} · max ${m.uploadMs.max} · TB ${m.uploadMs.avg} · trung vị ${m.uploadMs.median}` : '—'}; cả đợt gửi: ${sc.uploadWallMs} ms`);
    L.push(`- Thời gian AI xử lý (ms, parsed_at − uploaded_at): ${m.aiMs ? `min ${m.aiMs.min} · max ${m.aiMs.max} · TB ${m.aiMs.avg} · trung vị ${m.aiMs.median}` : '—'}`);
    L.push(`- Tổng thời gian từ request đầu tới CV cuối xong (đo phía client, sai số ±${POLL_INTERVAL_MS} ms do chu kỳ hỏi): ${sc.totalProcessingMs} ms`);
    L.push(`- Toàn vẹn: \`${JSON.stringify(sc.integrity)}\``);
    if (sc.matching) L.push(`- Matching sau khi đọc CV (${sc.matching.wallMs} ms cho 10 yêu cầu đồng thời): \`${JSON.stringify(sc.matching.rows)}\``);
    L.push(`- Hàng đợi: \`${JSON.stringify(sc.queue)}\``);
  }
  L.push('', `Tài khoản test tạo trong lần chạy (vẫn còn trong DB): ${report.accounts.join(', ')}`);
  return L.join('\n') + '\n';
}

async function main() {
  if (!CV_DIR) { console.error('CV_DIR is required'); process.exit(2); }
  await mkdir(OUT_DIR, { recursive: true });
  const health = await api(null, 'GET', '/health');
  if (health.status !== 200) { console.error(`BLOCKED: ${BASE}/health → ${health.status} ${health.error ?? ''}`); process.exit(2); }
  const ds = await dataset();
  log(`dataset: ${ds.chosen.length} files chosen of ${ds.totalCandidates} candidates`);
  if (ds.chosen.length < 10) log(`WARNING: only ${ds.chosen.length} CV files available — reported as is, nothing invented`);
  await writeFile(join(OUT_DIR, 'cv-map.local.json'), JSON.stringify(ds.chosen.map((f) => ({ id: f.id, file: f.name })), null, 1));

  let admin = null;
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const a = await api(null, 'POST', '/auth/login', { json: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD } });
    admin = a.status === 200 ? a.body.accessToken : null;
  }

  const accounts = [];
  const created = [];
  const scenarios = [];
  if (SCENARIOS.includes('A')) {
    const s = await newStudent('a');
    accounts.push(s.email);
    created.push(s);
    const sc = await runScenario('A', ds.chosen.map((file) => ({ student: s, file })), [s], admin);
    sc.verdict = verdict(sc);
    scenarios.push(sc);
  }
  if (SCENARIOS.includes('B')) {
    const students = [];
    for (let i = 0; i < ds.chosen.length; i++) {
      const s = await newStudent(`b${String(i + 1).padStart(2, '0')}`);
      students.push(s);
      accounts.push(s.email);
      created.push(s);
    }
    const sc = await runScenario('B', ds.chosen.map((file, i) => ({ student: students[i], file })), students, admin);
    sc.verdict = verdict(sc);
    scenarios.push(sc);
  }
  const healthAfter = await api(null, 'GET', '/health');
  const statuses = scenarios.map((s) => s.verdict.status);
  const finalStatus = statuses.includes('FAIL') ? 'FAIL' : statuses.includes('PARTIALLY VERIFIED') ? 'PARTIALLY VERIFIED' : 'PASS';
  const report = {
    testCase: 'TC-CV-CONCURRENT-001', runAt: new Date().toISOString(), baseUrl: BASE, finalStatus,
    healthBefore: health.status, healthAfter: healthAfter.status, pollTimeoutMs: POLL_TIMEOUT_MS,
    dataset: { totalCandidates: ds.totalCandidates, skipped: ds.skipped, dupHashes: ds.dupHashes,
      files: ds.chosen.map(({ id, ext, size, declaredMime, actual, matchesExtension, sha256 }) => ({ id, ext, size, declaredMime, actual, matchesExtension, sha256: sha256.slice(0, 12) })) },
    accounts, scenarios,
  };
  await writeFile(join(OUT_DIR, 'cv-upload-concurrent-report.json'), JSON.stringify(report, null, 1));
  await writeFile(join(OUT_DIR, 'cv-upload-concurrent-report.md'), markdown(report));
  // For the runner's storage check (MinIO objects per student vs stored versions); local only, ids are not personal data.
  await writeFile(join(OUT_DIR, 'student-ids.local.txt'), created.map((s) => s.studentId).join('\n') + '\n');
  await writeFile(join(OUT_DIR, 'stamp.local.txt'), STAMP);
  log(`FINAL: ${finalStatus} — report in ${OUT_DIR}`);
  process.exit(finalStatus === 'FAIL' ? 1 : 0);
}

main().catch((e) => { console.error('BLOCKED:', scrub(e.message)); process.exit(2); });
