#!/usr/bin/env node
/**
 * Access-control scan of every REST endpoint of the running Core API. The expected access of each endpoint is read from
 * the @Public / @Roles decorators of the source; then the endpoint is called without a token and with each wrong role.
 * Expected: 401 without a token, 403 with a wrong role. Guards run before validation, so no data is read or changed.
 *
 * usage: node scripts/e2e/rbac-scan.mjs [baseUrl]     (exit 1 if any endpoint answers something else)
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const BASE = process.argv[2] ?? 'http://localhost:3001/api/v1';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../backend/core/src');
const files = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? files(join(d, e.name)) : /\.ts$/.test(e.name) && !/spec|\.d\.ts/.test(e.name) ? [join(d, e.name)] : []);
const roles = (s) => { const m = /@Roles\(([^)]*)\)/.exec(s); return m ? m[1].match(/STUDENT|BUSINESS|ADMIN/g) ?? [] : null; };
const routes = [];
for (const f of files(ROOT)) {
  const src = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const parts = src.split(/(?=@Controller\()/).slice(1);
  let head = src.split(/@Controller\(/)[0].split(/import [^;]*;/).pop() ?? '';
  for (const p of parts) {
    const prefix = /@Controller\((?:'([^']*)')?/.exec(p)[1] ?? '';
    const classHead = (head.match(/(?:@Roles\([^)]*\)|@Public\(\))\s*$/)?.[0] ?? "") + p.slice(0, p.search(/(?:export )?class \w/));
    const classRoles = roles(classHead), classPublic = /@Public\(\)/.test(classHead);
    const body = p.slice(p.search(/(?:export )?class \w/)).replace(/(?:@\w+\([^)]*\)\s*)+$/, '');
    const re = /@(Get|Post|Put|Patch|Delete)\((?:'([^']*)')?\)/g;
    let m, prev = 0;
    while ((m = re.exec(body))) {
      const next = body.slice(m.index).search(/\n\s*(?:async )?\w+\(/);
      const before = body.slice(Math.max(prev, body.lastIndexOf('\n\n', m.index), body.lastIndexOf('}\n', m.index), body.lastIndexOf('; }', m.index)), m.index);
      const deco = before + body.slice(m.index, m.index + (next < 0 ? 200 : next));
      prev = m.index;
      routes.push({ method: m[1].toUpperCase(), path: [prefix, m[2] ?? ''].filter(Boolean).join('/'), roles: roles(deco) ?? classRoles, open: /@Public\(\)/.test(deco) || classPublic });
    }
    head = p;
  }
}
const login = async (email, password) => (await (await fetch(`${BASE}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) })).json()).accessToken;
const token = { STUDENT: await login('student@sscip.local', 'Student@12345'), BUSINESS: await login('hr@sscip.local', 'Business@12345'), ADMIN: await login('admin@sscip.local', 'Admin@12345') };
const call = async (r, t) => (await fetch(`${BASE}/${r.path.replace(/:\w+/g, '00000000-0000-0000-0000-000000000000')}`, { method: r.method, headers: t ? { authorization: `Bearer ${t}` } : {} })).status;
let guarded = 0, noToken = 0, wrong = 0, wrongOk = 0; const bad = [];
for (const r of routes) {
  if (r.open) continue;
  guarded++;
  const s = await call(r);
  if (s === 401) noToken++; else bad.push(`${r.method} /${r.path} without a token -> ${s}`);
  for (const role of Object.keys(token)) {
    if (!r.roles || r.roles.includes(role)) continue;
    wrong++;
    const x = await call(r, token[role]);
    if (x === 403) wrongOk++; else bad.push(`${r.method} /${r.path} as ${role} -> ${x}`);
  }
}
if (process.env.LIST) routes.forEach((r) => console.log(r.method, `/${r.path}`, r.open ? 'PUBLIC' : (r.roles ?? ['signed-in']).join(',')));
console.log(`${routes.length} endpoints: ${routes.length - guarded} public, ${guarded} guarded`);
console.log(`no token: ${noToken}/${guarded} refused (401); wrong role: ${wrongOk}/${wrong} refused (403)`);
bad.forEach((b) => console.log('BAD ', b));
process.exit(bad.length ? 1 : 0);
