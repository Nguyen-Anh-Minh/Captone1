import { smtpConfigFromEnv } from './mail.service';

describe('smtpConfigFromEnv', () => {
  it('is off without host, user or password', () => {
    expect(smtpConfigFromEnv({})).toBeNull();
    expect(smtpConfigFromEnv({ SMTP_HOST: 'smtp.gmail.com', SMTP_USER: 'a@gmail.com' })).toBeNull();
  });

  it('reads Gmail settings, strips spaces of an App Password, port 465 is implicit TLS', () => {
    const c = smtpConfigFromEnv({ SMTP_HOST: 'smtp.gmail.com', SMTP_USER: 'team@gmail.com', SMTP_PASS: 'abcd efgh ijkl mnop' });
    expect(c).toEqual({ host: 'smtp.gmail.com', port: 465, secure: true, user: 'team@gmail.com', pass: 'abcdefghijklmnop', from: 'Smart Career <team@gmail.com>' });
    expect(smtpConfigFromEnv({ SMTP_HOST: 'h', SMTP_USER: 'u', SMTP_PASS: 'p', SMTP_PORT: '587', MAIL_FROM: 'X <x@y.z>' }))
      .toMatchObject({ port: 587, secure: false, from: 'X <x@y.z>' });
  });
});
