import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './configure-app';

async function bootstrap() {
  for (const k of ['JWT_ACCESS_SECRET', 'INTERNAL_SERVICE_TOKEN']) {
    if (!process.env[k]) throw new Error(`Missing env ${k} (see .env.example)`);
  }
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT ?? 3001));
}
bootstrap();
