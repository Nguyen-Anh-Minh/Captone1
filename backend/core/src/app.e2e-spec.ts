import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from './app.module';
import { configureApp } from './configure-app';
import { MessagingService } from './infrastructure/messaging/messaging.service';
import { StorageService } from './infrastructure/storage/storage.service';

/**
 * Boot smoke test: builds the real AppModule against MySQL (DATABASE_URL, migrated + seeded),
 * so Nest DI / module wiring errors fail CI. RabbitMQ and S3 are stubbed.
 */
describe('Core boot (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MessagingService).useValue({ subscribe: jest.fn().mockResolvedValue(undefined), relay: jest.fn() })
      .overrideProvider(StorageService).useValue({ put: jest.fn(), signedUrl: jest.fn() })
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => { await app?.close(); });

  it('GET /health', () => request(app.getHttpServer()).get('/api/v1/health').expect(200, { status: 'ok' }));

  it('GET /jobs reads the database', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/jobs').expect(200);
    expect(res.body).toMatchObject({ items: expect.any(Array), page: 1, size: 20 });
  });

  it('GET /home/summary aggregates open jobs (BE-2 demo data from 0006)', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/home/summary').expect(200);
    expect(res.body).toMatchObject({ totalJobs: expect.any(Number), fields: expect.any(Array), topCompanies: expect.any(Array) });
    const filtered = await request(app.getHttpServer()).get('/api/v1/jobs?salaryMin=1000000&sort=salary&page=1&size=5').expect(200);
    expect(filtered.body).toMatchObject({ items: expect.any(Array), page: 1, size: 5 });
  });

  it('protected route without token -> 401 { code, message }', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/students/me/profile').expect(401);
    expect(res.body).toEqual({ code: 'UNAUTHORIZED', message: 'Missing access token' });
  });

  it('seeded admin can log in and read admin stats', async () => {
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login')
      .send({ email: 'admin@sscip.local', password: 'Admin@12345' }).expect(200);
    expect(login.body.role).toBe('ADMIN');
    const stats = await request(app.getHttpServer()).get('/api/v1/admin/stats')
      .set('Authorization', `Bearer ${login.body.accessToken}`).expect(200);
    expect(stats.body).toHaveProperty('students');
    // Paginated + ordered query (TypeORM needs property names in orderBy here).
    const users = await request(app.getHttpServer()).get('/api/v1/admin/users?status=ACTIVE')
      .set('Authorization', `Bearer ${login.body.accessToken}`).expect(200);
    expect(users.body.items.map((u: { email: string }) => u.email)).toContain('admin@sscip.local');
    const companies = await request(app.getHttpServer()).get('/api/v1/admin/companies?status=PENDING')
      .set('Authorization', `Bearer ${login.body.accessToken}`).expect(200);
    expect(companies.body).toMatchObject({ items: expect.any(Array), total: expect.any(Number) });
  });
});
