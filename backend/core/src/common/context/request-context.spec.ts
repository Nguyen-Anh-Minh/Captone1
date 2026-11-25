import type { Request, Response } from 'express';
import { currentRequestId, requestContext, withRequestId } from './request-context';

const run = (incoming?: string) => {
  const headers: Record<string, string> = {};
  const req = { header: () => incoming } as unknown as Request;
  const res = { setHeader: (k: string, v: string) => { headers[k] = v; } } as unknown as Response;
  let inside: string | undefined;
  requestContext(req, res, () => { inside = currentRequestId(); });
  return { headers, inside };
};

describe('request context', () => {
  it('keeps a well-formed incoming id and returns it', () => {
    const { headers, inside } = run('abc12345-trace');
    expect(inside).toBe('abc12345-trace');
    expect(headers['x-request-id']).toBe('abc12345-trace');
  });

  it('replaces a malformed id with a new one', () => {
    const { inside } = run('bad id with spaces\n');
    expect(inside).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('runs consumer handlers with the event trace id, outside any request', async () => {
    expect(currentRequestId()).toBeUndefined();
    expect(await withRequestId('evt-trace-0001', async () => currentRequestId())).toBe('evt-trace-0001');
  });
});
