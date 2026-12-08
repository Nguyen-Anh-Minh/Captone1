#!/usr/bin/env node
/**
 * TC-PERF-LOAD-001 (OBJ-05, audit U-03) — stepped load test of the running website. Node 20, no package.
 *
 * Virtual users (VU) each loop: think time THINK_MS (random 0.5x–1.5x), then one request from a browsing mix:
 *   35% GET /jobs?page=1&size=20 · 20% GET /jobs/:id · 10% GET /home/summary   (public)
 *   25% GET /match/recommended · 10% GET /match?cvVersionId&jobId               (signed-in student)
 * Stages run one after another (STAGES, e.g. "50,100,200,500"), each for STAGE_S seconds. A stage whose error rate
 * passes 20 % ends the run (the next stage would only measure overload).
 * Students: STUDENTS test accounts load<i>.<stamp>@sscip.local, each with the FICTIONAL CV of api-latency.mjs
 * (random passwords, never written). Nothing is deleted.
 * The load generator runs on the same PC as the site, so results are a lower bound for that PC, not production.
 *
 * env: BASE_URL OUT_DIR STAGES (50,100,200,500) STAGE_S (45) THINK_MS (1000) STUDENTS (5)
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { api, stats, student } from './api-latency.mjs';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000/api/v1';
const OUT_DIR = process.env.OUT_DIR ?? './perf-out';
const STAGES = (process.env.STAGES ?? '50,100,200,500').split(',').map(Number).filter((n) => n > 0);
const STAGE_MS = Number(process.env.STAGE_S ?? 45) * 1000;
const THINK_MS = Number(process.env.THINK_MS ?? 1000);
const STUDENTS = Number(process.env.STUDENTS ?? 5);
const log = (...a) => console.log(new Date().toISOString().slice(11, 23), ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  let ok = 0;
  for (let t = 0; t < 120 && ok < 10; t++) { const h = await api(null, 'GET', '/health'); ok = h.status === 200 ? ok + 1 : 0; await sleep(h.status === 200 ? 200 : 1000); }
  if (ok < 10) { log('BLOCKED: website not stable'); process.exit(2); }
  const jobs = await api(null, 'GET', '/jobs?page=1&size=20');
  const jobIds = (jobs.body?.items ?? []).map((j) => j.id);
  if (!jobIds.length) { log('BLOCKED: no open job'); process.exit(2); }
  const users = [];
  for (let i = 1; i <= STUDENTS; i++) {
    const s = await student(`load${i}`);
    log(`student ${i}/${STUDENTS}: CV ${s.parseStatus} in ${s.parsedMs} ms`);
    users.push(s);
  }
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const mix = [
    [0.35, 'GET /jobs (list)', () => api(null, 'GET', '/jobs?page=1&size=20')],
    [0.20, 'GET /jobs/:id', () => api(null, 'GET', `/jobs/${pick(jobIds)}`)],
    [0.10, 'GET /home/summary', () => api(null, 'GET', '/home/summary')],
    [0.25, 'GET /match/recommended', () => { const u = pick(users); return api(u.token, 'GET', '/match/recommended'); }],
    [0.10, 'GET /match (one job)', () => { const u = pick(users); return api(u.token, 'GET', `/match?cvVersionId=${u.versionId}&jobId=${pick(jobIds)}`); }],
  ];
  const choose = () => { let r = Math.random(); for (const m of mix) { if ((r -= m[0]) <= 0) return m; } return mix[0]; };

  const results = [];
  for (const vus of STAGES) {
    const rows = []; const t0 = performance.now(); const end = t0 + STAGE_MS;
    const vu = async () => {
      await sleep(Math.random() * THINK_MS); // spread the start
      while (performance.now() < end) {
        const [, name, call] = choose();
        const r = await call();
        rows.push({ name, ms: r.ms, status: r.status, error: r.error });
        await sleep(THINK_MS * (0.5 + Math.random()));
      }
    };
    await Promise.all(Array.from({ length: vus }, vu));
    const secs = (performance.now() - t0) / 1000;
    const errs = rows.filter((r) => r.status === 0 || r.status >= 500).length;
    const per = {};
    for (const r of rows) (per[r.name] ??= []).push(r.ms);
    const stage = { vus, seconds: Math.round(secs), requests: rows.length, rps: +(rows.length / secs).toFixed(1),
      errors: errs, errorRate: +(errs / Math.max(1, rows.length)).toFixed(4), all: stats(rows.map((r) => r.ms)),
      byEndpoint: Object.fromEntries(Object.entries(per).map(([k, v]) => [k, stats(v)])),
      statuses: rows.reduce((a, r) => ((a[r.status] = (a[r.status] ?? 0) + 1), a), {}),
      errorCodes: rows.filter((r) => r.status === 0).reduce((a, r) => ((a[r.error] = (a[r.error] ?? 0) + 1), a), {}) };
    results.push(stage);
    log(`VU ${vus}: ${stage.requests} req, ${stage.rps} req/s, p50 ${stage.all.p50} p95 ${stage.all.p95} ms, errors ${errs} (${(stage.errorRate * 100).toFixed(2)}%) ${JSON.stringify(stage.errorCodes)}`);
    if (stage.errorRate > 0.2) { log('error rate > 20 % - stopping'); break; }
    await sleep(5000);
  }
  const report = { test: 'TC-PERF-LOAD-001', at: new Date().toISOString(), base: BASE, thinkMs: THINK_MS, stageSeconds: STAGE_MS / 1000,
    students: users.map((u) => u.email), stages: results,
    note: 'Tải sinh từ cùng máy chạy hệ thống (Docker Desktop); kết quả là cận dưới cho máy này, không phải năng lực production.' };
  const tag = process.env.REPORT_TAG ? `-${process.env.REPORT_TAG}` : '';
  await writeFile(join(OUT_DIR, `load-test-report${tag}.json`), JSON.stringify(report, null, 2));
  const md = [`# TC-PERF-LOAD-001 — Kiểm thử tải theo bậc (${report.at})`, '',
    `Người dùng ảo (VU) lặp: nghỉ ~${THINK_MS} ms rồi gửi 1 yêu cầu (35% danh sách việc, 20% chi tiết việc, 10% trang chủ, 25% gợi ý việc, 10% điểm 1 việc). Mỗi bậc ${STAGE_MS / 1000} s. Lỗi = HTTP 5xx hoặc mất kết nối.`, '',
    '| VU đồng thời | Yêu cầu | req/s | p50 (ms) | p95 (ms) | max (ms) | Lỗi | Tỉ lệ lỗi |', '|---|---|---|---|---|---|---|---|',
    ...results.map((s) => `| ${s.vus} | ${s.requests} | ${s.rps} | ${s.all.p50} | ${s.all.p95} | ${s.all.max} | ${s.errors} | ${(s.errorRate * 100).toFixed(2)}% |`), '',
    '## p95 theo API (ms)', '', '| VU | ' + mix.map((m) => m[1]).join(' | ') + ' |', '|---|' + mix.map(() => '---').join('|') + '|',
    ...results.map((s) => `| ${s.vus} | ` + mix.map((m) => s.byEndpoint[m[1]]?.p95 ?? '—').join(' | ') + ' |'), '', report.note,
    `Tài khoản test: ${users.map((u) => u.email).join(', ')}`].join('\n');
  await writeFile(join(OUT_DIR, `load-test-report${tag}.md`), md + '\n');
  log('report written');
}

main().catch((e) => { log('BLOCKED:', e.message); process.exit(2); });
