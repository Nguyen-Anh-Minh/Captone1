import { HttpException, Injectable, ServiceUnavailableException } from '@nestjs/common';

/**
 * Internal REST client to the AI Service with timeout and a simple circuit breaker (SYS-09).
 * When the AI Service is down, Core keeps working and AI endpoints return 503.
 */
@Injectable()
export class AiClient {
  private failures = 0;
  private openUntil = 0;

  async get<T>(path: string, timeoutMs = 8000): Promise<T> {
    if (Date.now() < this.openUntil) throw new ServiceUnavailableException('AI features are temporarily unavailable');
    try {
      const res = await fetch(`${process.env.AI_SERVICE_URL ?? 'http://localhost:8000'}${path}`, {
        method: 'GET',
        headers: { 'x-internal-token': process.env.INTERNAL_SERVICE_TOKEN ?? '' },
        signal: AbortSignal.timeout(timeoutMs),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status >= 500) this.trip();
        throw new HttpException(data, res.status);
      }
      this.failures = 0;
      return data as T;
    } catch (e) {
      if (e instanceof HttpException) throw e;
      this.trip();
      throw new ServiceUnavailableException('AI features are temporarily unavailable');
    }
  }

  async post<T>(path: string, body: unknown, timeoutMs = 8000): Promise<T> {
    if (Date.now() < this.openUntil) throw new ServiceUnavailableException('AI features are temporarily unavailable');
    try {
      const res = await fetch(`${process.env.AI_SERVICE_URL ?? 'http://localhost:8000'}${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-internal-token': process.env.INTERNAL_SERVICE_TOKEN ?? '' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status >= 500) this.trip();
        throw new HttpException(data, res.status);
      }
      this.failures = 0;
      return data as T;
    } catch (e) {
      if (e instanceof HttpException) throw e;
      this.trip();
      throw new ServiceUnavailableException('AI features are temporarily unavailable');
    }
  }

  private trip() {
    if (++this.failures >= 3) { this.openUntil = Date.now() + 30_000; this.failures = 0; }
  }
}
