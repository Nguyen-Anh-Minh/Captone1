import { Injectable, Logger } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  /** Optional HTML version (the text one is always sent too, for clients that show plain text). */
  html?: string;
}

/** SMTP settings from .env; Gmail: smtp.gmail.com, port 465, the Gmail address and an App Password (README §Email). */
export interface SmtpConfig { host: string; port: number; secure: boolean; user: string; pass: string; from: string }

export function smtpConfigFromEnv(env: NodeJS.ProcessEnv = process.env): SmtpConfig | null {
  const host = env.SMTP_HOST?.trim();
  const user = env.SMTP_USER?.trim();
  // Google shows App Passwords as 4 groups of 4 letters: spaces are allowed when pasted.
  const pass = env.SMTP_PASS?.replace(/\s+/g, '');
  if (!host || !user || !pass) return null;
  const port = Number(env.SMTP_PORT ?? 465);
  return {
    host, user, pass, port,
    secure: env.SMTP_SECURE ? env.SMTP_SECURE === 'true' : port === 465,
    from: env.MAIL_FROM?.trim() || `Smart Career <${user}>`,
  };
}

/**
 * Outgoing e-mail. With SMTP_HOST/SMTP_USER/SMTP_PASS set (Gmail SMTP + App Password, OPEN_DECISIONS §10) mail is
 * really sent. Without them: outside production the message is written to the server log (development); in
 * production nothing is sent and a warning is logged. A failed send is logged and rethrown to the caller.
 */
@Injectable()
export class MailService {
  private readonly log = new Logger(MailService.name);
  private readonly config = smtpConfigFromEnv();
  private transporter: Transporter | null = null;

  constructor() {
    if (this.config) this.log.log(`Mail: SMTP ${this.config.host}:${this.config.port} as ${this.config.user}`);
  }

  get enabled(): boolean { return this.config !== null; }

  async send(message: MailMessage): Promise<void> {
    if (!this.config) {
      if (process.env.NODE_ENV === 'production') {
        this.log.warn(`No mail provider configured; "${message.subject}" was not sent`);
        return;
      }
      this.log.log(`[dev mail] to=${message.to} subject="${message.subject}"\n${message.text}`);
      return;
    }
    this.transporter ??= createTransport({
      host: this.config.host, port: this.config.port, secure: this.config.secure,
      auth: { user: this.config.user, pass: this.config.pass },
    });
    try {
      await this.transporter.sendMail({ from: this.config.from, to: message.to, subject: message.subject, text: message.text, html: message.html });
    } catch (e) {
      // Never log the message body: it may hold a one-time code.
      this.log.error(`SMTP send failed for "${message.subject}": ${(e as Error).message}`);
      throw e;
    }
  }
}
