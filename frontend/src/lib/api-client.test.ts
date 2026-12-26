import { strict as assert } from 'node:assert';
import { afterEach, test } from 'node:test';
import { apiClient } from './api-client';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });
const respond = (status: number, body: string) => {
  globalThis.fetch = (async () => new Response(body || null, { status, headers: body ? { 'content-type': 'application/json' } : {} })) as typeof fetch;
};

test('a 200 with an empty body is a success (admin "Duyệt" used to fail here although the server had approved)', async () => {
  respond(200, '');
  assert.equal(await apiClient('/admin/companies/1/verification', { method: 'PATCH' }), undefined);
});

test('a 204 and a JSON body still work', async () => {
  respond(204, '');
  assert.equal(await apiClient('/x', { method: 'POST' }), undefined);
  respond(200, '{"ok":true}');
  assert.deepEqual(await apiClient('/x'), { ok: true });
});

test('an error keeps the server message', async () => {
  respond(409, '{"code":"CONFLICT","message":"Tin đã được người khác xử lý"}');
  await assert.rejects(apiClient('/x'), (e: Error) => e.message === 'Tin đã được người khác xử lý');
});

test('after a reload the token comes from the refresh cookie and is never written to storage', async () => {
  const store = new Map<string, string>([['sscip.session', '{"role":"STUDENT"}']]);
  const g = globalThis as unknown as Record<string, unknown>;
  g.localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) };
  g.document = { cookie: '' };
  g.window = { location: { pathname: '/student', search: '' }, dispatchEvent: () => true };
  const calls: [string, string | null][] = [];
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    calls.push([String(url), new Headers(init.headers).get('authorization')]);
    const body = String(url).endsWith('/auth/refresh') ? { accessToken: 'fresh', role: 'STUDENT' } : { ok: true };
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  try {
    assert.deepEqual(await apiClient('/profile'), { ok: true });
    assert.equal(calls.length, 2);
    assert.ok(calls[0][0].endsWith('/auth/refresh'));
    assert.equal(calls[1][1], 'Bearer fresh');
    assert.equal(store.get('sscip.session'), '{"role":"STUDENT"}');
  } finally { delete g.window; delete g.document; delete g.localStorage; }
});
