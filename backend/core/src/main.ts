import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { configureApp } from './configure-app';

async function bootstrap() {
  for (const k of ['JWT_ACCESS_SECRET', 'INTERNAL_SERVICE_TOKEN']) {
    if (!process.env[k]) throw new Error(`Missing env ${k} (see .env.example)`);
  }
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // The web forwards /api/v1 from inside the Docker network: take the client IP from X-Forwarded-For only when the
  // request comes from a private address (sign-in throttling counts per client IP).
  app.set('trust proxy', 'loopback, linklocal, uniquelocal');
  configureApp(app);
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT ?? 3001));
}
bootstrap();
