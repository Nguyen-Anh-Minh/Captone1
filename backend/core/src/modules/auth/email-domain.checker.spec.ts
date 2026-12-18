import { BadRequestException } from '@nestjs/common';
import { EmailDomainChecker } from './email-domain.checker';

const err = (code: string) => Object.assign(new Error(code), { code });

describe('EmailDomainChecker', () => {
  it('accepts a domain with MX records and the demo domain without lookup', async () => {
    const lookup = jest.fn().mockResolvedValue([{ exchange: 'gmail-smtp-in.l.google.com' }]);
    const c = new EmailDomainChecker(lookup);
    await expect(c.assertDeliverable('a@gmail.com')).resolves.toBeUndefined();
    await expect(c.assertDeliverable('hr@demo.sscip.local')).resolves.toBeUndefined();
    expect(lookup).toHaveBeenCalledTimes(1);
  });

  it('refuses throw-away mailboxes and domains that do not exist or have a null MX', async () => {
    await expect(new EmailDomainChecker(jest.fn()).assertDeliverable('x@mailinator.com')).rejects.toBeInstanceOf(BadRequestException);
    await expect(new EmailDomainChecker(jest.fn().mockRejectedValue(err('ENOTFOUND'))).assertDeliverable('x@khong-co-that.vn')).rejects.toBeInstanceOf(BadRequestException);
    await expect(new EmailDomainChecker(jest.fn().mockResolvedValue([{ exchange: '.' }])).assertDeliverable('x@example.com')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('does not block when DNS itself fails (the code still proves the mailbox)', async () => {
    await expect(new EmailDomainChecker(jest.fn().mockRejectedValue(err('ECONNREFUSED'))).assertDeliverable('a@duytan.edu.vn')).resolves.toBeUndefined();
  });
});
