import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import * as amqp from 'amqplib';
import { Repository } from 'typeorm';
import { withRequestId } from '../../common/context/request-context';
import { OutboxEvent } from './outbox-event.entity';
import { nextRetry, RETRY_DELAYS_MS, RETRY_HEADER, retryQueueName } from './retry-policy';

export const EXCHANGE = 'sscip.events';
type Handler = (payload: Record<string, any>) => Promise<void>;

/**
 * RabbitMQ connection + outbox relay (Design §2.5).
 * Every 2 s pending outbox rows are published to the topic exchange and marked SENT.
 * Rows are claimed with SELECT … FOR UPDATE SKIP LOCKED, so several Core instances never publish the same row.
 */
@Injectable()
export class MessagingService implements OnModuleDestroy {
  private readonly log = new Logger(MessagingService.name);
  private conn?: Awaited<ReturnType<typeof amqp.connect>>;
  private ch?: amqp.Channel;
  private relaying = false;

  constructor(@InjectRepository(OutboxEvent) private readonly outbox: Repository<OutboxEvent>) {}

  private async channel(): Promise<amqp.Channel> {
    if (this.ch) return this.ch;
    try {
      this.conn = await amqp.connect(process.env.RABBITMQ_URL ?? 'amqp://localhost');
      this.conn.on('error', (err) => {
        this.log.warn(`RabbitMQ connection error: ${err.message}`);
        this.ch = undefined;
        this.conn = undefined;
      });
      this.conn.on('close', () => {
        this.ch = undefined;
        this.conn = undefined;
      });

      this.ch = await this.conn.createChannel();
      this.ch.on('error', (err) => {
        this.log.warn(`RabbitMQ channel error: ${err.message}`);
        this.ch = undefined;
      });
      this.ch.on('close', () => {
        this.ch = undefined;
      });

      await this.ch.assertExchange(EXCHANGE, 'topic', { durable: true });
      return this.ch;
    } catch (e) {
      this.ch = undefined;
      this.conn = undefined;
      throw e;
    }
  }

  /**
   * Subscribe a durable queue (with dead-letter queue) to a routing key. A failed message is retried after
   * 30 s, 2 min and 10 min through TTL queues (retry-policy.ts), then dead-lettered.
   */
  async subscribe(queue: string, routingKey: string, handler: Handler) {
    try {
      const ch = await this.channel();
      await ch.assertQueue(`${queue}.dlq`, { durable: true });
      for (let attempt = 1; attempt <= RETRY_DELAYS_MS.length; attempt++) {
        await ch.assertQueue(retryQueueName(queue, attempt), {
          durable: true, messageTtl: RETRY_DELAYS_MS[attempt - 1], deadLetterExchange: '', deadLetterRoutingKey: queue,
        });
      }
      await ch.assertQueue(queue, { durable: true, deadLetterExchange: '', deadLetterRoutingKey: `${queue}.dlq` });
      await ch.bindQueue(queue, EXCHANGE, routingKey);
      await ch.consume(queue, async (msg) => {
        if (!msg) return;
        try {
          const payload = JSON.parse(msg.content.toString()) as Record<string, any>;
          await withRequestId(typeof payload.traceId === 'string' ? payload.traceId : undefined, () => handler(payload));
          ch.ack(msg);
        } catch (e) {
          const attempt = nextRetry(msg.properties.headers?.[RETRY_HEADER]);
          if (attempt === null) {
            this.log.error(`${queue} handler gave up: ${(e as Error).message}`);
            ch.nack(msg, false, false); // -> DLQ
            return;
          }
          this.log.warn(`${queue} handler failed (${(e as Error).message}); retry ${attempt}`);
          ch.sendToQueue(retryQueueName(queue, attempt), msg.content, { persistent: true, headers: { [RETRY_HEADER]: attempt } });
          ch.ack(msg);
        }
      });
    } catch (e) {
      this.log.warn(`Subscribe to ${queue} delayed: ${(e as Error).message}`);
    }
  }

  @Interval(2000)
  async relay() {
    if (this.relaying) return;
    this.relaying = true;
    try {
      const ch = await this.channel();
      await this.outbox.manager.transaction(async (em) => {
        const pending = await em.getRepository(OutboxEvent).createQueryBuilder('o')
          .where('o.status = :s', { s: 'PENDING' }).orderBy('o.id', 'ASC').take(50)
          .setLock('pessimistic_write').setOnLocked('skip_locked').getMany();
        for (const ev of pending) {
          // occurredAt: when the business change happened, so consumers can log the queue wait (P6).
          ch.publish(EXCHANGE, ev.eventType, Buffer.from(JSON.stringify({ eventId: ev.eventId, occurredAt: ev.createdAt, ...ev.payload })), {
            persistent: true, messageId: ev.eventId, type: ev.eventType,
          });
          await em.getRepository(OutboxEvent).update(ev.id, { status: 'SENT', sentAt: new Date(), attempts: ev.attempts + 1 });
        }
      });
    } catch (e) {
      this.log.warn(`Outbox relay paused: ${(e as Error).message}`); // retried on next tick
    } finally {
      this.relaying = false;
    }
  }

  /**
   * Messages waiting in each queue and its dead-letter queue (admin health view). Uses a throwaway channel because
   * checkQueue closes the channel when a queue does not exist yet.
   */
  async queueDepths(queues: string[]): Promise<{ queue: string; ready: number | null; dead: number | null }[]> {
    await this.channel();
    const conn = this.conn;
    if (!conn) return queues.map((queue) => ({ queue, ready: null, dead: null }));
    const count = async (name: string): Promise<number | null> => {
      const probe = await conn.createChannel();
      probe.on('error', () => undefined);
      try {
        return (await probe.checkQueue(name)).messageCount;
      } catch {
        return null;
      } finally {
        await probe.close().catch(() => undefined);
      }
    };
    return Promise.all(queues.map(async (queue) => ({ queue, ready: await count(queue), dead: await count(`${queue}.dlq`) })));
  }

  async onModuleDestroy() {
    await this.ch?.close().catch(() => undefined);
    await this.conn?.close().catch(() => undefined);
  }
}
