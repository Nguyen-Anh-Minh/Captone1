import { Global, Module } from '@nestjs/common';
import { COUNTER_STORE, counterStoreFromEnv } from './counter-store';
import { RateLimitGuard } from './rate-limit.guard';

/** One counter store for the whole process (Redis when REDIS_URL is set), used by every rate limit. */
@Global()
@Module({
  providers: [{ provide: COUNTER_STORE, useFactory: () => counterStoreFromEnv() }, RateLimitGuard],
  exports: [COUNTER_STORE, RateLimitGuard],
})
export class RateLimitModule {}
