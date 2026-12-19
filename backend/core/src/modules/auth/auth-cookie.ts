import type { Request, Response } from 'express';

/**
 * Refresh token in an httpOnly cookie (audit item 4): page scripts can never read it, so an XSS bug cannot steal the
 * long-lived credential. The cookie is sent only to /api/v1/auth (refresh, logout) and only by same-site requests
 * (SameSite=Strict); the web calls Core on its own origin through the Next rewrite, so this is a first-party cookie.
 * The short-lived access token is still returned in the JSON body.
 */
export const REFRESH_COOKIE = 'sc_refresh';
const COOKIE_PATH = '/api/v1/auth';

/** Secure flag: AUTH_COOKIE_SECURE=true|false when set, otherwise on in production (HTTPS) and off in dev (http). */
const secure = () => (process.env.AUTH_COOKIE_SECURE ? process.env.AUTH_COOKIE_SECURE === 'true' : process.env.NODE_ENV === 'production');

export function setRefreshCookie(res: Response, token: string) {
  const days = Number(process.env.JWT_REFRESH_TTL_DAYS ?? 7);
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true, secure: secure(), sameSite: 'strict', path: COOKIE_PATH, maxAge: days * 86_400_000,
  });
}

export function clearRefreshCookie(res: Response) {
  res.clearCookie(REFRESH_COOKIE, { httpOnly: true, secure: secure(), sameSite: 'strict', path: COOKIE_PATH });
}

/** Reads the cookie from the raw header (no cookie-parser dependency). */
export function readRefreshCookie(req: Request): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() !== REFRESH_COOKIE) continue;
    const value = part.slice(eq + 1).trim();
    try { return decodeURIComponent(value) || undefined; } catch { return undefined; }
  }
  return undefined;
}

/**
 * Clients without a cookie jar (the e2e scripts) ask for the refresh token in the body with this header.
 * Browsers never send it, so the web never sees the token in JavaScript.
 */
export const TOKEN_IN_BODY_HEADER = 'x-refresh-token-transport';
export const wantsTokenInBody = (req: Request) => String(req.headers[TOKEN_IN_BODY_HEADER] ?? '').toLowerCase() === 'body';

/** The session answer: the refresh token goes to the cookie; the body carries it only when the client asked. */
export function sessionResponse<T extends { refreshToken: string }>(req: Request, res: Response, session: T) {
  setRefreshCookie(res, session.refreshToken);
  if (wantsTokenInBody(req)) return session;
  const { refreshToken: _omit, ...rest } = session;
  return rest;
}
