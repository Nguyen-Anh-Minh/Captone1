import type { NextFunction, Request, Response } from 'express';
import { securityHeaders } from './security-headers';

describe('securityHeaders', () => {
  it('sets the baseline headers and calls next', () => {
    const headers: Record<string, string> = {};
    const res = { setHeader: (k: string, v: string) => { headers[k] = v; }, removeHeader: jest.fn() } as unknown as Response;
    const next = jest.fn() as unknown as NextFunction;
    securityHeaders({} as Request, res, next);
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['Content-Security-Policy']).toContain("frame-ancestors 'none'");
    expect(next).toHaveBeenCalled();
  });
});
