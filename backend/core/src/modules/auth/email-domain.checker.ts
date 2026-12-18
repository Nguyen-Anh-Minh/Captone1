import { BadRequestException, Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { resolveMx } from 'dns/promises';
import { DEMO_DOMAIN, emailDomain, isDisposableDomain } from './domain/email-domain';

export type MxLookup = (domain: string) => Promise<{ exchange: string }[]>;
/** DI token to replace the DNS lookup (tests). */
export const MX_LOOKUP = 'MX_LOOKUP';
const LOOKUP_TIMEOUT_MS = 4000;

/**
 * Refuses throw-away mailboxes and domains that cannot receive mail. DNS trouble on our side (timeout, no network)
 * does not block a registration: the OTP still proves the address.
 */
@Injectable()
export class EmailDomainChecker {
  private readonly log = new Logger(EmailDomainChecker.name);

  private readonly lookup: MxLookup;

  constructor(@Optional() @Inject(MX_LOOKUP) lookup?: MxLookup) {
    this.lookup = lookup ?? resolveMx;
  }

  async assertDeliverable(email: string): Promise<void> {
    const domain = emailDomain(email);
    if (DEMO_DOMAIN.test(domain)) return;
    if (isDisposableDomain(domain)) throw new BadRequestException('Không dùng được email tạm thời. Hãy đăng ký bằng email bạn dùng thường xuyên.');
    let mx: { exchange: string }[];
    try {
      mx = await Promise.race([
        this.lookup(domain),
        new Promise<never>((_, reject) => setTimeout(() => reject(Object.assign(new Error('timeout'), { code: 'ETIMEOUT' })), LOOKUP_TIMEOUT_MS).unref()),
      ]);
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === 'ENOTFOUND' || code === 'ENODATA') throw new BadRequestException(`Tên miền "${domain}" không nhận được email. Hãy kiểm tra lại địa chỉ.`);
      this.log.warn(`MX lookup for ${domain} failed (${code ?? 'error'}); relying on the e-mailed code`);
      return;
    }
    if (!mx.some((r) => r.exchange && r.exchange !== '.')) throw new BadRequestException(`Tên miền "${domain}" không nhận được email. Hãy kiểm tra lại địa chỉ.`);
  }
}
