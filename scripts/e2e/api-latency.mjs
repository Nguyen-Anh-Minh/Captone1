#!/usr/bin/env node
/**
 * TC-PERF-API-001 (M10) — API latency on the running website: p50 / p95 / max per endpoint, sequential and with
 * 10 concurrent requests, plus the CV pipeline stages (upload answer, upload → parsed).
 * Read-only towards the product code; Node 20 only (fetch, FormData), no package.
 *
 * It registers ONE new test student perf.<stamp>@sscip.local (random password, never written anywhere), gives the AI
 * notice consent, uploads a FICTIONAL CV ("Nguyễn Văn Mẫu", example.com, no real person) and measures:
 *   public:  GET /home/summary, /jobs?page=1&size=20, /jobs/:id
 *   student: GET /match/recommended, /match?cvVersionId&jobId, /students/me/profile, /students/me/cv-review,
 *            /students/me/career/{radar,dna,mobility}, POST /match/simulate
 *   admin (only if ADMIN_EMAIL / ADMIN_PASSWORD are set): GET /admin/stats, /admin/ai-ops, /admin/users?page=1
 * The first call of each endpoint is reported apart ("cold": caches empty), then N sequential calls, then N calls with
 * C at a time. Nothing is deleted; the test account stays (named in the report).
 *
 * env: BASE_URL (http://localhost:3000/api/v1)  OUT_DIR (./perf-out)  N (30)  C (10)  POLL_TIMEOUT_S (180)
 * usage: node scripts/e2e/api-latency.mjs      exit 0 = done (numbers are measurements, not a pass/fail), 2 = blocked
 */
import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000/api/v1';
const OUT_DIR = process.env.OUT_DIR ?? './perf-out';
const N = Number(process.env.N ?? 30);
const C = Number(process.env.C ?? 10);
const POLL_TIMEOUT_MS = Number(process.env.POLL_TIMEOUT_S ?? 180) * 1000;
const STAMP = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const PASSWORD = `Prf-${randomBytes(9).toString('base64url')}!7`;
const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
// Fictional CV (no real person): backend intern, Java/Node.js, ĐH Duy Tân, TOEIC, AWS CCP.
const FICTIONAL_CV_DOCX = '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';

const log = (...a) => console.log(new Date().toISOString().slice(11, 23), ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function api(token, method, path, { json, form } = {}) {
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

export function stats(values) {
  const v = [...values].sort((a, b) => a - b);
  const pick = (p) => (v.length ? v[Math.min(v.length - 1, Math.max(0, Math.ceil(p * v.length) - 1))] : null);
  const r = (x) => (x == null ? null : Math.round(x));
  return { n: v.length, p50: r(pick(0.5)), p95: r(pick(0.95)), max: r(v.at(-1) ?? null) };
}

async function measure(name, call) {
  const statuses = {};
  const note = (r) => { statuses[r.status] = (statuses[r.status] ?? 0) + 1; return r.status >= 400 || r.status === 0 ? 1 : 0; };
  const cold = await call();
  let errors = note(cold);
  const seq = [];
  for (let i = 0; i < N; i++) {
    const r = await call();
    seq.push(r.ms);
    errors += note(r);
  }
  const conc = [];
  for (let i = 0; i < N; i += C) {
    const batch = await Promise.all(Array.from({ length: Math.min(C, N - i) }, () => call()));
    for (const r of batch) { conc.push(r.ms); errors += note(r); }
  }
  const row = { name, coldMs: Math.round(cold.ms), coldStatus: cold.status, sequential: stats(seq), concurrent: stats(conc), errors, statuses };
  log(`${name.padEnd(42)} cold ${row.coldMs} ms | seq p50 ${row.sequential.p50} p95 ${row.sequential.p95} | x${C} p50 ${row.concurrent.p50} p95 ${row.concurrent.p95} | errors ${errors}`);
  return row;
}

export async function student(prefix = 'perf') {
  const email = `${prefix}.${STAMP}@sscip.local`;
  const reg = await api(null, 'POST', '/auth/register', { json: { email, password: PASSWORD, fullName: 'Perf Test', role: 'STUDENT' } });
  if (![200, 201].includes(reg.status)) throw new Error(`register: HTTP ${reg.status}`);
  const login = await api(null, 'POST', '/auth/login', { json: { email, password: PASSWORD } });
  if (login.status !== 200) throw new Error(`login: HTTP ${login.status}`);
  const token = login.body.accessToken;
  if ((await api(token, 'POST', '/cvs/consent')).status !== 204) throw new Error('consent failed');
  const cv = await api(token, 'POST', '/cvs', { json: { name: 'Perf CV' } });
  if (![200, 201].includes(cv.status)) throw new Error(`create CV: HTTP ${cv.status}`);
  const fd = new FormData();
  fd.append('file', new Blob([Buffer.from(FICTIONAL_CV_DOCX, 'base64')], { type: DOCX_MIME }), 'cv-mau.docx');
  const up = await api(token, 'POST', `/cvs/${cv.body.id}/versions`, { form: fd });
  if (up.status !== 202) throw new Error(`upload: HTTP ${up.status}`);
  const t0 = performance.now();
  let status = 'UPLOADED';
  while (performance.now() - t0 < POLL_TIMEOUT_MS) {
    await sleep(500);
    const v = await api(token, 'GET', `/cvs/${cv.body.id}/versions/${up.body.versionId}`);
    status = v.body?.parseStatus ?? status;
    if (status === 'PARSED' || status === 'FAILED') break;
  }
  const parsedMs = Math.round(performance.now() - t0);
  // The profile sync runs on the cv.parsed event; GET /cvs also reconciles it.
  for (let i = 0; i < 20; i++) {
    await api(token, 'GET', '/cvs');
    const p = await api(token, 'GET', '/students/me/profile');
    if (p.body?.cvSourceVersionId === up.body.versionId) break;
    await sleep(500);
  }
  return { email, token, cvId: cv.body.id, versionId: up.body.versionId, uploadMs: Math.round(up.ms), parsedMs, parseStatus: status };
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  // Right after a deploy the containers are still warming up: wait for 10 healthy answers in a row (max 2 min) so a
  // start-up 502 is not counted as an API error.
  let healthyInRow = 0;
  for (let t = 0; t < 120 && healthyInRow < 10; t++) {
    const h = await api(null, 'GET', '/health');
    healthyInRow = h.status === 200 ? healthyInRow + 1 : 0;
    await sleep(h.status === 200 ? 200 : 1000);
  }
  if (healthyInRow < 10) { log('BLOCKED: website not stable (health)'); process.exit(2); }
  const jobs = await api(null, 'GET', '/jobs?page=1&size=20');
  const jobId = jobs.body?.items?.[0]?.id;
  if (!jobId) { log('BLOCKED: no open job to measure'); process.exit(2); }

  log('creating the test student and reading the fictional CV…');
  const s = await student();
  log(`CV: upload answered in ${s.uploadMs} ms, ${s.parseStatus} after ${s.parsedMs} ms`);
  const rec = await api(s.token, 'GET', '/match/recommended');
  const target = rec.body?.items?.[0]?.job?.id ?? jobId;
  const detail = await api(null, 'GET', `/jobs/${target}`);
  const skillIds = (detail.body?.skills ?? []).map((x) => x.skillId ?? x.id ?? x.skill?.id).filter(Boolean).slice(0, 3);

  const rows = [];
  const pub = (name, path) => measure(name, () => api(null, 'GET', path));
  const me = (name, method, path, json) => measure(name, () => api(s.token, method, path, json ? { json } : {}));
  rows.push(await pub('GET /home/summary', '/home/summary'));
  rows.push(await pub('GET /jobs?page=1&size=20', '/jobs?page=1&size=20'));
  rows.push(await pub('GET /jobs/:id', `/jobs/${target}`));
  rows.push(await me('GET /students/me/profile', 'GET', '/students/me/profile'));
  rows.push(await me('GET /match/recommended', 'GET', '/match/recommended'));
  rows.push(await me('GET /match?cvVersionId&jobId', 'GET', `/match?cvVersionId=${s.versionId}&jobId=${target}`));
  rows.push(await me('GET /students/me/cv-review', 'GET', '/students/me/cv-review'));
  rows.push(await me('GET /students/me/career/radar', 'GET', '/students/me/career/radar'));
  rows.push(await me('GET /students/me/career/dna', 'GET', '/students/me/career/dna'));
  rows.push(await me('GET /students/me/career/mobility', 'GET', '/students/me/career/mobility'));
  if (skillIds.length) rows.push(await me('POST /match/simulate', 'POST', '/match/simulate', { jobId: target, skillIds }));

  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const a = await api(null, 'POST', '/auth/login', { json: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD } });
    if (a.status === 200) {
      const t = a.body.accessToken;
      for (const [name, path] of [['GET /admin/stats', '/admin/stats'], ['GET /admin/ai-ops', '/admin/ai-ops'], ['GET /admin/users?page=1', '/admin/users?page=1&size=20']]) {
        rows.push(await measure(name, () => api(t, 'GET', path)));
      }
    } else log('admin login failed; admin endpoints skipped');
  }

  const report = {
    test: 'TC-PERF-API-001', at: new Date().toISOString(), base: BASE, n: N, concurrency: C,
    account: s.email, cv: { uploadMs: s.uploadMs, parsedMs: s.parsedMs, parseStatus: s.parseStatus }, endpoints: rows,
    note: 'Một máy dev (Docker Desktop), dữ liệu demo; số đo trên máy này, không phải cam kết hiệu năng production.',
  };
  await writeFile(join(OUT_DIR, 'api-latency-report.json'), JSON.stringify(report, null, 2));
  const md = [
    `# TC-PERF-API-001 — Độ trễ API (${report.at})`, '',
    `Một máy dev, dữ liệu demo. N = ${N} lượt tuần tự + ${N} lượt theo lô ${C} đồng thời cho mỗi API; "lần đầu" = lượt đầu tiên (cache rỗng). Đơn vị ms.`, '',
    `CV hư cấu: upload trả lời ${s.uploadMs} ms; ${s.parseStatus} sau ${s.parsedMs} ms (tính cả thời gian chờ hàng đợi). Tài khoản test: ${s.email}.`, '',
    '| API | Lần đầu | p50 | p95 | max | p50 (x' + C + ') | p95 (x' + C + ') | Lỗi |', '|---|---|---|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.name} | ${r.coldMs}${r.coldStatus >= 400 ? ` (${r.coldStatus})` : ''} | ${r.sequential.p50} | ${r.sequential.p95} | ${r.sequential.max} | ${r.concurrent.p50} | ${r.concurrent.p95} | ${r.errors} |`),
    '', report.note,
  ].join('\n');
  await writeFile(join(OUT_DIR, 'api-latency-report.md'), md + '\n');
  log('report written to', OUT_DIR);
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  main().catch((e) => { log('BLOCKED:', e.message); process.exit(2); });
}
