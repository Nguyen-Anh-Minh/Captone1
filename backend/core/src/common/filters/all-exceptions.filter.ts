import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Response } from 'express';
import { currentRequestId } from '../context/request-context';

export interface ApiErrorBody { code: string; message: string; }

/** Turns every error into { code, message } (ARCHITECTURE §7). Request bodies and tokens are never logged. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly log = new Logger(AllExceptionsFilter.name);

  catch(raw: unknown, host: ArgumentsHost) {
    const exception = fromBodyParser(raw) ?? raw;
    const res = host.switchToHttp().getResponse<Response>();
    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const requestId = currentRequestId();
    if (status >= 500) this.log.error(`[req ${requestId ?? '-'}] ${exception instanceof Error ? exception.stack : String(exception)}`);
    res.status(status).json({ ...toBody(exception, status), ...(requestId ? { requestId } : {}) });
  }
}

export function toBody(exception: unknown, status: number): ApiErrorBody {
  // 503 is raised on purpose (AI Service down/busy) and its message is safe to show; other 5xx stay generic.
  const intended503 = exception instanceof HttpException && status === HttpStatus.SERVICE_UNAVAILABLE;
  if (!(exception instanceof HttpException) || (status >= 500 && !intended503)) {
    return { code: 'INTERNAL_ERROR', message: 'Something went wrong, please try again later' };
  }
  const response = exception.getResponse();
  const raw = typeof response === 'string' ? response : (response as { message?: unknown }).message;
  const message = Array.isArray(raw) ? raw.join('; ') : typeof raw === 'string' ? raw : exception.message;
  return { code: HttpStatus[status] ?? 'ERROR', message };
}

/**
 * Errors thrown by Express' body parser before Nest sees the request (D-02): a body over the size limit was answered 500,
 * malformed JSON too. They carry `type` ("entity.too.large", "entity.parse.failed", ...) and a 4xx `status`.
 */
export function fromBodyParser(exception: unknown): HttpException | null {
  const e = exception as { type?: unknown; status?: unknown; statusCode?: unknown } | null;
  if (!e || typeof e.type !== 'string' || !e.type.startsWith('entity.')) return null;
  const status = Number(e.status ?? e.statusCode);
  if (!Number.isInteger(status) || status < 400 || status >= 500) return null;
  const message = e.type === 'entity.too.large' ? 'Dữ liệu gửi lên quá lớn.'
    : e.type === 'entity.parse.failed' ? 'Dữ liệu gửi lên không đúng định dạng JSON.' : 'Dữ liệu gửi lên không hợp lệ.';
  return new HttpException(message, status);
}

