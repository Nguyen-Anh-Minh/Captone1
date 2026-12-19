import type { Request, Response } from 'express';
import { readRefreshCookie, REFRESH_COOKIE, sessionResponse, TOKEN_IN_BODY_HEADER } from './auth-cookie';

describe('refresh token cookie (audit item 4)', () => {
  const res = () => ({ cookie: jest.fn(), clearCookie: jest.fn() }) as unknown as Response & { cookie: jest.Mock };
  const req = (headers: Record<string, string> = {}) => ({ headers }) as unknown as Request;
  const session = { accessToken: 'a', refreshToken: 'r', role: 'STUDENT' as const };

  it('puts the refresh token in an httpOnly, SameSite=Strict cookie scoped to /api/v1/auth and leaves it out of the body', () => {
    const r = res();
    const out = sessionResponse(req(), r, session);
    expect(out).toEqual({ accessToken: 'a', role: 'STUDENT' });
    expect(r.cookie).toHaveBeenCalledWith(REFRESH_COOKIE, 'r', expect.objectContaining({ httpOnly: true, sameSite: 'strict', path: '/api/v1/auth' }));
  });

  it('a script that asks for it (header) still gets the token in the body', () => {
    expect(sessionResponse(req({ [TOKEN_IN_BODY_HEADER]: 'body' }), res(), session)).toEqual(session);
  });

  it('reads the cookie among others and ignores a malformed value', () => {
    expect(readRefreshCookie(req({ cookie: `sscip.role=STUDENT; ${REFRESH_COOKIE}=abc%2D1; other=x` }))).toBe('abc-1');
    expect(readRefreshCookie(req({ cookie: `${REFRESH_COOKIE}=%E0%A4%A` }))).toBeUndefined();
    expect(readRefreshCookie(req())).toBeUndefined();
  });
});
