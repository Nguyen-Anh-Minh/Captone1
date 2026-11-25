// Runs every src/**/*.test.ts with node:test (Node 20+), through scripts/ts-test-loader.mjs.
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = [];
const walk = (dir) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p); } else if (/\.test\.tsx?$/.test(e.name)) files.push(p);
  }
};
walk(path.join(root, 'src'));
if (!files.length) { console.log('No test files'); process.exit(0); }
const r = spawnSync(process.execPath, ['--import', './scripts/ts-test-loader.mjs', '--test', ...files], { cwd: root, stdio: 'inherit' });
process.exit(r.status ?? 1);
