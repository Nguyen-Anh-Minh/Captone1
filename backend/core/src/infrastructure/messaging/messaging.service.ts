import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import * as amqp from 'amqplib';
import { Repository } from 'typeorm';
import { OutboxEvent } from './outbox-event.entity';

export const EXCHANGE = 'sscip.events';
type Handler = (payload: Record<string, any>) => Promise<void>;

/**
 * RabbitMQ connection + outbox relay (Design §2.5).
 * Every 2 s pending outbox rows are published to the topic exchange and marked SENT.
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

  /** Subscribe a durable queue (with dead-letter queue) to a routing key. */
  async subscribe(queue: string, routingKey: string, handler: Handler) {
    try {
      const ch = await this.channel();
      await ch.assertQueue(`${queue}.dlq`, { durable: true });
      await ch.assertQueue(queue, { durable: true, deadLetterExchange: '', deadLetterRoutingKey: `${queue}.dlq` });
      await ch.bindQueue(queue, EXCHANGE, routingKey);
      await ch.consume(queue, async (msg) => {
        if (!msg) return;
        try {
          await handler(JSON.parse(msg.content.toString()));
          ch.ack(msg);
        } catch (e) {
          this.log.error(`${queue} handler failed: ${(e as Error).message}`);
          ch.nack(msg, false, false); // -> DLQ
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
      const pending = await this.outbox.find({ where: { status: 'PENDING' }, order: { id: 'ASC' }, take: 50 });
      if (!pending.length) return;
      const ch = await this.channel();
      for (const ev of pending) {
        ch.publish(EXCHANGE, ev.eventType, Buffer.from(JSON.stringify({ eventId: ev.eventId, ...ev.payload })), {
          persistent: true, messageId: ev.eventId, type: ev.eventType,
        });
        await this.outbox.update(ev.id, { status: 'SENT', sentAt: new Date(), attempts: ev.attempts + 1 });
      }
    } catch (e) {
      this.log.warn(`Outbox relay paused: ${(e as Error).message}`); // retried on next tick
    } finally {
      this.relaying = false;
    }
  }

  async onModuleDestroy() {
    await this.ch?.close().catch(() => undefined);
    await this.conn?.close().catch(() => undefined);
  }
}
