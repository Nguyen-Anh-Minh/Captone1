/**
 * "Email thật" at registration (2026-12 request): the address must be well formed, its domain must not be a known
 * throw-away mailbox service, and the domain must accept mail (DNS MX, checked by EmailDomainChecker). The final
 * proof is the 6-digit code sent to it (OTP): only the owner of the mailbox can activate the account.
 */
export const DISPOSABLE_DOMAINS: ReadonlySet<string> = new Set([
  'mailinator.com', 'yopmail.com', 'guerrillamail.com', 'guerrillamail.net', 'sharklasers.com', '10minutemail.com',
  '10minutemail.net', 'tempmail.com', 'temp-mail.org', 'temp-mail.io', 'tempmail.net', 'throwawaymail.com', 'getnada.com',
  'trashmail.com', 'maildrop.cc', 'dispostable.com', 'fakeinbox.com', 'mintemail.com', 'mohmal.com', 'emailondeck.com',
  'moakt.com', 'tempail.com', 'mail.tm', 'mailnesia.com', 'spamgourmet.com', 'burnermail.io', 'inboxkitten.com',
]);

/** Domains of demo accounts (never receive mail): accepted without DNS so seeded data keeps working. */
export const DEMO_DOMAIN = /(^|\.)sscip\.local$/;

export function emailDomain(email: string): string {
  return email.trim().toLowerCase().split('@').pop() ?? '';
}

export function isDisposableDomain(domain: string): boolean {
  const d = domain.toLowerCase();
  for (const bad of DISPOSABLE_DOMAINS) if (d === bad || d.endsWith(`.${bad}`)) return true;
  return false;
}
