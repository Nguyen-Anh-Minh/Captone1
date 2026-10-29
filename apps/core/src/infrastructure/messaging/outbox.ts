import { EntityManager } from 'typeorm';
import { OutboxEvent } from './outbox-event.entity';

/**
 * Transactional outbox (Design §2.5): call inside the same transaction as the
 * business change. The relay (OutboxRelay) publishes pending rows to RabbitMQ.
 * Payloads carry IDs only, never CV content.
 */
export async function enqueueEvent(em: EntityManager, eventType: string, payload: Record<string, unknown>) {
  const outbox = em.getRepository(OutboxEvent);
  await outbox.save(outbox.create({ eventType, payload, status: 'PENDING', attempts: 0 }));
}
