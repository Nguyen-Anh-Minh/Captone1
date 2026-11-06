import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Notification } from './entities/notification.entity';

export interface NewNotification { userId: string; type: string; title: string; body: string; link?: string; dedupeKey?: string; }

@Injectable()
export class NotificationsService {
  constructor(@InjectRepository(Notification) private readonly repo: Repository<Notification>) {}

  /** Notification failures must never break the calling flow (Design §2.9). */
  async notify(n: NewNotification) {
    try {
      await this.repo.createQueryBuilder().insert().values(n).orIgnore().execute(); // dedupe_key UNIQUE
    } catch { /* logged by TypeORM; non-blocking */ }
  }

  list(userId: string, unreadOnly: boolean) {
    return this.repo.find({
      where: { userId, ...(unreadOnly ? { readAt: IsNull() } : {}) },
      order: { createdAt: 'DESC' }, take: 50,
    });
  }

  /** Badge on the bell icon (ST-18.1). */
  async unreadCount(userId: string): Promise<{ unread: number }> {
    return { unread: await this.repo.countBy({ userId, readAt: IsNull() }) };
  }

  async markAllRead(userId: string): Promise<void> {
    await this.repo.update({ userId, readAt: IsNull() }, { readAt: new Date() });
  }

  async markRead(userId: string, id: string) {
    const r = await this.repo.update({ id, userId }, { readAt: new Date() });
    if (!r.affected) throw new NotFoundException();
  }
}
