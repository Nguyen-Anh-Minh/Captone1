// Minimal ESM loader for unit tests of pure TypeScript helpers (no extra dependency: uses the project's own
// `typescript`). Resolves the "@/..." alias and extension-less imports, and strips types. Not used by Next.js.
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { register } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

if (!globalThis.__tsTestLoaderRegistered) {
  globalThis.__tsTestLoaderRegistered = true;
  register(import.meta.url, import.meta.url);
}

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
const EXTS = ['.ts', '.tsx', '/index.ts', '/index.tsx'];

function withExt(file) {
  if (existsSync(file) && /\.(ts|tsx|js|mjs)$/.test(file)) return file;
  for (const e of EXTS) if (existsSync(file + e)) return file + e;
  return null;
}

export async function resolve(specifier, context, next) {
  let base = null;
  if (specifier.startsWith('@/')) base = path.join(SRC, specifier.slice(2));
  else if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith('file:')) {
    base = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier);
  }
  const file = base && withExt(base);
  if (file) return { url: pathToFileURL(file).href, shortCircuit: true, format: 'module' };
  return next(specifier, context);
}

export async function load(url, context, next) {
  if (!/\.(ts|tsx)$/.test(url)) return next(url, context);
  const ts = (await import('typescript')).default;
  const source = await readFile(fileURLToPath(url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, verbatimModuleSyntax: false },
    fileName: fileURLToPath(url),
  });
  return { format: 'module', source: outputText, shortCircuit: true };
}
