import { EntityManager } from 'typeorm';
import { currentRequestId } from '../../common/context/request-context';
import { OutboxEvent } from './outbox-event.entity';

/**
 * Transactional outbox (Design §2.5): call inside the same transaction as the
 * business change. The relay (OutboxRelay) publishes pending rows to RabbitMQ.
 * Payloads carry IDs only, never CV content. `traceId` = the request that caused the event (correlation).
 */
export async function enqueueEvent(em: EntityManager, eventType: string, payload: Record<string, unknown>) {
  const outbox = em.getRepository(OutboxEvent);
  const traceId = currentRequestId();
  await outbox.save(outbox.create({ eventType, payload: traceId ? { traceId, ...payload } : payload, status: 'PENDING', attempts: 0 }));
}
