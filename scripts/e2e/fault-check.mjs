#!/usr/bin/env node
/**
 * TC-REL-FAULT-001 (audit F-13) — what the website does while the AI service or Redis is stopped.
 * Driven by sscip-fault.cmd, which stops/starts the containers between the steps:
 *   STEP=down   (AI stopped)    new test student fault.<stamp>, upload the fictional CV: must be accepted (202);
 *                               public pages and the student's pages must still answer; state saved to OUT_DIR.
 *   STEP=up     (AI restarted)  the CV uploaded while AI was down must reach PARSED (event kept in outbox/queue).
 *   STEP=redis  (Redis stopped) job list and match endpoints must still answer (cache miss only).
 *   STEP=mq     (after RabbitMQ was restarted) a NEW CV must still be parsed: the AI consumers reconnect.
 * Each step appends to fault-report.md. Node 20, no package. Nothing is deleted except the state file of this run.
 */
import { appendFile, readFile, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { api, student } from './api-latency.mjs';

const OUT_DIR = process.env.OUT_DIR ?? './perf-out';
const STEP = process.env.STEP ?? 'down';
const STATE = join(OUT_DIR, 'fault-state.json');
const REPORT = join(OUT_DIR, 'fault-report.md');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const line = (s) => appendFile(REPORT, s + '\n');

async function checks(token) {
  const out = [];
  const one = async (name, call) => { const r = await call(); out.push(`| ${STEP} | ${name} | ${r.status} | ${Math.round(r.ms)} |`); return r; };
  await one('GET /health', () => api(null, 'GET', '/health'));
  await one('GET /jobs', () => api(null, 'GET', '/jobs?page=1&size=20'));
  await one('GET /home/summary', () => api(null, 'GET', '/home/summary'));
  if (token) {
    await one('GET /students/me/profile', () => api(token, 'GET', '/students/me/profile'));
    await one('GET /match/recommended', () => api(token, 'GET', '/match/recommended'));
    await one('GET /cvs', () => api(token, 'GET', '/cvs'));
  }
  return out;
}

async function main() {
  if (STEP === 'down') {
    await writeFile(REPORT, `# TC-REL-FAULT-001 — Ngắt AI / Redis (${new Date().toISOString()})\n\n| Bước | Kiểm tra | HTTP | ms |\n|---|---|---|---|\n`);
    // student() waits for PARSED; with AI down it stops after POLL_TIMEOUT_S (set to 20 by sscip-fault.cmd).
    const s = await student('fault');
    await line(`| down | Upload CV khi AI dừng | 202 | ${s.uploadMs} |`);
    await line(`| down | Trạng thái CV sau ${Math.round(s.parsedMs / 1000)} s | ${s.parseStatus} | — |`);
    for (const r of await checks(s.token)) await line(r);
    await writeFile(STATE, JSON.stringify({ token: s.token, cvId: s.cvId, versionId: s.versionId, email: s.email, at: Date.now() }));
  } else if (STEP === 'up') {
    const st = JSON.parse(await readFile(STATE, 'utf8'));
    const t0 = performance.now(); let status = '?';
    while (performance.now() - t0 < 300_000) {
      const v = await api(st.token, 'GET', `/cvs/${st.cvId}/versions/${st.versionId}`);
      status = v.body?.parseStatus ?? status;
      if (status === 'PARSED' || status === 'FAILED') break;
      await sleep(2000);
    }
    await line(`| up | CV tải lúc AI dừng → sau khi bật lại | ${status} | ${Math.round(performance.now() - t0)} |`);
    for (const r of await checks(st.token)) await line(r);
    await line(`\nTài khoản test: ${st.email}`);
  } else if (STEP === 'redis') {
    const st = JSON.parse(await readFile(STATE, 'utf8'));
    for (const r of await checks(st.token)) await line(r);
    await unlink(STATE).catch(() => {});
  } else if (STEP === 'mq') {
    const s = await student('faultmq'); // waits up to POLL_TIMEOUT_S for PARSED
    await line(`| mq | CV mới sau khi khởi động lại RabbitMQ | ${s.parseStatus} | ${s.parsedMs} |`);
    await line(`\nTài khoản test: ${s.email}`);
  }
  console.log('step', STEP, 'done');
}

main().catch((e) => { console.log('BLOCKED:', e.message); process.exit(2); });
