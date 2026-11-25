import { INestApplication, ValidationPipe } from '@nestjs/common';
import { requestContext } from './common/context/request-context';
import { securityHeaders } from './common/http/security-headers';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';

/** HTTP setup shared by main.ts and the boot smoke test, so both run the same pipeline. */
export function configureApp(app: INestApplication) {
  app.use(requestContext);
  app.use(securityHeaders);
  app.setGlobalPrefix('api/v1');
  app.enableCors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost:3000', exposedHeaders: ['x-request-id'] });
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
}
