import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Notification } from './entities/notification.entity';

/** users.role_id of ADMIN (users/entities/user.entity ROLE_IDS); kept here so this module stays dependency-free. */
const ADMIN_ROLE_ID = 3;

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

  /** Same notification to several people (each with its own dedupe key when one is given). */
  async notifyMany(userIds: string[], n: Omit<NewNotification, 'userId'>) {
    for (const userId of new Set(userIds)) {
      await this.notify({ ...n, userId, dedupeKey: n.dedupeKey ? `${n.dedupeKey}:${userId}` : undefined });
    }
  }

  /** Every active Admin (new company to verify, new job to moderate…). Never throws. */
  async notifyAdmins(n: Omit<NewNotification, 'userId'>) {
    try {
      const rows: { id: string }[] = await this.repo.manager.query(
        "SELECT id FROM users WHERE role_id = ? AND status = 'ACTIVE' AND deleted_at IS NULL", [ADMIN_ROLE_ID]);
      await this.notifyMany(rows.map((r) => r.id), n);
    } catch { /* non-blocking */ }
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
