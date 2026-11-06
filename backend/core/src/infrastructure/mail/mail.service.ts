import { Injectable, Logger } from '@nestjs/common';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

/**
 * Outgoing e-mail. The provider is not chosen yet (OPEN_DECISIONS §10), so the only transport is `log`:
 * outside production it writes the message to the server log so links can be opened while developing;
 * in production nothing is sent and a warning is logged. Plug the real provider in `send` only.
 */
@Injectable()
export class MailService {
  private readonly log = new Logger(MailService.name);

  async send(message: MailMessage): Promise<void> {
    if (process.env.NODE_ENV === 'production') {
      this.log.warn(`No mail provider configured; "${message.subject}" was not sent`);
      return;
    }
    this.log.log(`[dev mail] to=${message.to} subject="${message.subject}"\n${message.text}`);
  }
}
