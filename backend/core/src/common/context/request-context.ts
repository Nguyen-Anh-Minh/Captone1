import { AsyncLocalStorage } from 'async_hooks';
import { randomUUID } from 'crypto';
import type { NextFunction, Request, Response } from 'express';

/**
 * Correlation id of one HTTP request (or one consumed event). It is sent to the AI Service as `x-request-id`,
 * copied into outbox events as `traceId` and written in error logs, so one user action can be followed across
 * Web → Core → RabbitMQ → AI → Core.
 */
const store = new AsyncLocalStorage<{ requestId: string }>();
const SAFE_ID = /^[A-Za-z0-9._-]{8,64}$/;

export function currentRequestId(): string | undefined {
  return store.getStore()?.requestId;
}

/** Runs `fn` with a given id (used by consumers, which have no HTTP request). */
export function withRequestId<T>(id: string | undefined, fn: () => T): T {
  return store.run({ requestId: id && SAFE_ID.test(id) ? id : randomUUID() }, fn);
}

export function requestContext(req: Request, res: Response, next: NextFunction) {
  const incoming = req.header('x-request-id');
  const requestId = incoming && SAFE_ID.test(incoming) ? incoming : randomUUID();
  res.setHeader('x-request-id', requestId);
  store.run({ requestId }, next);
}
