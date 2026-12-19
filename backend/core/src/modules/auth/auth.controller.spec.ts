import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../../configure-app';
import { RateLimitModule } from '../../infrastructure/rate-limit/rate-limit.module';
import { UsersService } from '../users/users.service';
import { AuthController } from './auth.controller';
import { REFRESH_COOKIE } from './auth-cookie';
import { AuthService } from './auth.service';

/** HTTP wiring of the auth endpoints (audit items 4 and 6): cookie in, cookie out, no refresh token in the body. */
describe('AuthController (HTTP)', () => {
  let app: INestApplication;
  const auth = {
    login: jest.fn().mockResolvedValue({ accessToken: 'acc', refreshToken: 'ref-1', role: 'STUDENT' }),
    refresh: jest.fn().mockResolvedValue({ accessToken: 'acc2', refreshToken: 'ref-2', role: 'STUDENT' }),
    logout: jest.fn(),
    register: jest.fn().mockResolvedValue({ status: 'ACTIVE', emailVerified: false, mailSent: true }),
  };

  beforeAll(async () => {
    delete process.env.REDIS_URL;
    const moduleRef = await Test.createTestingModule({
      imports: [RateLimitModule],
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: auth }, { provide: UsersService, useValue: {} }],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });
  afterAll(() => app.close());

  const cookieOf = (res: request.Response) => ([] as string[]).concat(res.headers['set-cookie'] ?? []).find((c) => c.startsWith(`${REFRESH_COOKIE}=`)) ?? '';

  it('login: access token in the body, refresh token only in an httpOnly cookie', async () => {
    const res = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: 'a@x.com', password: 'Correct#123' }).expect(200);
    expect(res.body).toEqual({ accessToken: 'acc', role: 'STUDENT' });
    const c = cookieOf(res);
    expect(c).toMatch(/^sc_refresh=ref-1;/);
    expect(c).toMatch(/HttpOnly/);
    expect(c).toMatch(/SameSite=Strict/);
    expect(c).toMatch(/Path=\/api\/v1\/auth/);
  });

  it('refresh reads the cookie and rotates it; no cookie → 401', async () => {
    const res = await request(app.getHttpServer()).post('/api/v1/auth/refresh').set('Cookie', `${REFRESH_COOKIE}=ref-1`).expect(200);
    expect(auth.refresh).toHaveBeenCalledWith('ref-1');
    expect(res.body).toEqual({ accessToken: 'acc2', role: 'STUDENT' });
    expect(cookieOf(res)).toMatch(/^sc_refresh=ref-2;/);
    await request(app.getHttpServer()).post('/api/v1/auth/refresh').expect(401);
  });

  it('logout revokes the cookie token and clears the cookie', async () => {
    const res = await request(app.getHttpServer()).post('/api/v1/auth/logout').set('Cookie', `${REFRESH_COOKIE}=ref-2`).expect(204);
    expect(auth.logout).toHaveBeenCalledWith('ref-2');
    expect(cookieOf(res)).toMatch(/^sc_refresh=;.*Expires=Thu, 01 Jan 1970/);
  });

  it('register refuses a weak password with the reason (audit item 8)', async () => {
    const res = await request(app.getHttpServer()).post('/api/v1/auth/register')
      .send({ email: 'w@x.com', password: 'abcdefgh', fullName: 'W', role: 'STUDENT' }).expect(400);
    expect(JSON.stringify(res.body)).toContain('Mật khẩu phải có ít nhất một chữ số.');
    expect(auth.register).not.toHaveBeenCalled();
  });

  it('register is limited to 20 per hour per IP (429 + Retry-After)', async () => {
    const body = { email: 'n@x.com', password: 'Correct#123', fullName: 'N', role: 'STUDENT' };
    // The weak-password request above already counted once (guards run before validation).
    for (let i = 0; i < 19; i++) await request(app.getHttpServer()).post('/api/v1/auth/register').send(body).expect(201);
    const res = await request(app.getHttpServer()).post('/api/v1/auth/register').send(body).expect(429);
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
  });

});
