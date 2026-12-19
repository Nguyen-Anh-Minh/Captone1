import { Injectable, Logger, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';

/** The checked claims of a Google ID token. */
export interface GoogleIdentity { sub: string; email: string; name: string | null }

/** Raw answer of https://oauth2.googleapis.com/tokeninfo (all values are strings). */
export interface GoogleTokenInfo { aud?: string; iss?: string; exp?: string; sub?: string; email?: string; email_verified?: string; name?: string }

const ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);
const INVALID = 'Đăng nhập Google không hợp lệ hoặc đã hết hạn. Hãy thử lại.';

/** Client ID of the Google OAuth web client (GOOGLE_CLIENT_ID in .env); empty → Google sign-in is off. */
export const googleClientId = () => (process.env.GOOGLE_CLIENT_ID ?? '').trim();

/** Pure check of the tokeninfo answer against our client ID; throws on anything wrong. */
export function checkGoogleClaims(info: GoogleTokenInfo, clientId: string, nowMs = Date.now()): GoogleIdentity {
  if (!info.aud || info.aud !== clientId) throw new UnauthorizedException(INVALID);
  if (!info.iss || !ISSUERS.has(info.iss)) throw new UnauthorizedException(INVALID);
  if (!info.exp || Number(info.exp) * 1000 <= nowMs) throw new UnauthorizedException(INVALID);
  if (!info.sub || !info.email) throw new UnauthorizedException(INVALID);
  if (info.email_verified !== 'true') throw new UnauthorizedException('Email Google này chưa được Google xác minh.');
  return { sub: info.sub, email: info.email.trim().toLowerCase(), name: info.name?.trim() || null };
}

/**
 * Verifies a Google ID token (from the "Đăng nhập với Google" popup) with Google's tokeninfo endpoint: Google checks
 * the signature and expiry, we check the audience (our client ID), issuer and that Google verified the email.
 */
@Injectable()
export class GoogleTokenVerifier {
  private readonly log = new Logger(GoogleTokenVerifier.name);

  async verify(credential: string): Promise<GoogleIdentity> {
    const clientId = googleClientId();
    if (!clientId) throw new ServiceUnavailableException('Đăng nhập Google chưa được cấu hình.');
    let res: Response;
    try {
      res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`, { signal: AbortSignal.timeout(8000) });
    } catch (e) {
      this.log.warn(`tokeninfo unreachable: ${(e as Error).message}`);
      throw new ServiceUnavailableException('Không kết nối được tới Google. Hãy thử lại sau.');
    }
    if (!res.ok) throw new UnauthorizedException(INVALID);
    return checkGoogleClaims((await res.json()) as GoogleTokenInfo, clientId);
  }
}
