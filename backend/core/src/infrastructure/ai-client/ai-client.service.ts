import { HttpException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { currentRequestId } from '../../common/context/request-context';

function headers(json: boolean): Record<string, string> {
  const h: Record<string, string> = { 'x-internal-token': process.env.INTERNAL_SERVICE_TOKEN ?? '' };
  if (json) h['content-type'] = 'application/json';
  const id = currentRequestId();
  if (id) h['x-request-id'] = id;
  return h;
}

/** FastAPI errors carry `detail`; anything else from the AI Service is summarised, never echoed raw. */
function aiMessage(data: unknown, status: number): string {
  const detail = (data as { detail?: unknown; message?: unknown } | null)?.detail ?? (data as { message?: unknown } | null)?.message;
  if (typeof detail === 'string' && detail.length <= 300) return detail;
  return status >= 500 ? 'Dịch vụ AI đang lỗi. Vui lòng thử lại sau ít phút.' : 'Dịch vụ AI từ chối yêu cầu.';
}

/**
 * Internal REST client to the AI Service with timeout and a simple circuit breaker (SYS-09).
 * The breaker opens only when the AI Service itself cannot be reached (network error or timeout).
 * An error the AI Service answers with (Gemini quota, a refused prompt...) belongs to that one feature,
 * so it is passed on as is and never blocks the other AI features.
 */
function unreachableMessage(e: unknown): string {
  const name = (e as { name?: string } | null)?.name;
  return name === 'TimeoutError' || name === 'AbortError'
    ? 'AI phản hồi quá lâu nên đã dừng chờ. Vui lòng thử lại.'
    : 'Không kết nối được dịch vụ AI. Kiểm tra container ai đang chạy (docker compose ps).';
}

@Injectable()
export class AiClient {
  private failures = 0;
  private openUntil = 0;

  async get<T>(path: string, timeoutMs = 8000): Promise<T> {
    if (Date.now() < this.openUntil) throw new ServiceUnavailableException('Dịch vụ AI vừa không phản hồi nhiều lần; thử lại sau 30 giây.');
    try {
      const res = await fetch(`${process.env.AI_SERVICE_URL ?? 'http://localhost:8000'}${path}`, {
        method: 'GET',
        headers: headers(false),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        this.failures = 0;
        throw new HttpException({ message: aiMessage(data, res.status) }, res.status);
      }
      this.failures = 0;
      return data as T;
    } catch (e) {
      if (e instanceof HttpException) throw e;
      this.trip();
      throw new ServiceUnavailableException(unreachableMessage(e));
    }
  }

  async post<T>(path: string, body: unknown, timeoutMs = 8000): Promise<T> {
    if (Date.now() < this.openUntil) throw new ServiceUnavailableException('Dịch vụ AI vừa không phản hồi nhiều lần; thử lại sau 30 giây.');
    try {
      const res = await fetch(`${process.env.AI_SERVICE_URL ?? 'http://localhost:8000'}${path}`, {
        method: 'POST',
        headers: headers(true),
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        this.failures = 0;
        throw new HttpException({ message: aiMessage(data, res.status) }, res.status);
      }
      this.failures = 0;
      return data as T;
    } catch (e) {
      if (e instanceof HttpException) throw e;
      this.trip();
      throw new ServiceUnavailableException(unreachableMessage(e));
    }
  }

  private trip() {
    if (++this.failures >= 3) { this.openUntil = Date.now() + 30_000; this.failures = 0; }
  }
}
