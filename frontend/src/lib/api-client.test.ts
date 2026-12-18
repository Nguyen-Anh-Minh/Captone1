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
