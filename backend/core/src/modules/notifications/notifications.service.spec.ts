import { NotFoundException } from '@nestjs/common';
import { IsNull, Repository } from 'typeorm';
import { Notification } from './entities/notification.entity';
import { NotificationsService } from './notifications.service';

describe('NotificationsService', () => {
  let qb: { insert: jest.Mock; values: jest.Mock; orIgnore: jest.Mock; execute: jest.Mock };
  let repo: { createQueryBuilder: jest.Mock; find: jest.Mock; update: jest.Mock };
  let service: NotificationsService;

  beforeEach(() => {
    qb = { insert: jest.fn().mockReturnThis(), values: jest.fn().mockReturnThis(), orIgnore: jest.fn().mockReturnThis(), execute: jest.fn() };
    repo = { createQueryBuilder: jest.fn(() => qb), find: jest.fn(), update: jest.fn() };
    service = new NotificationsService(repo as unknown as Repository<Notification>);
  });

  it('notify uses INSERT IGNORE so a repeated dedupe_key creates no duplicate', async () => {
    await service.notify({ userId: 'u1', type: 'T', title: 't', body: 'b', dedupeKey: 'k' });
    expect(qb.values).toHaveBeenCalledWith(expect.objectContaining({ dedupeKey: 'k' }));
    expect(qb.orIgnore).toHaveBeenCalled();
  });

  it('notify never throws into the calling flow', async () => {
    qb.execute.mockRejectedValue(new Error('db down'));
    await expect(service.notify({ userId: 'u1', type: 'T', title: 't', body: 'b' })).resolves.toBeUndefined();
  });

  it('notifyMany sends once per person, with a per-person dedupe key', async () => {
    await service.notifyMany(['u1', 'u2', 'u1'], { type: 'T', title: 't', body: 'b', dedupeKey: 'k' });
    expect(qb.values).toHaveBeenCalledTimes(2);
    expect(qb.values).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u2', dedupeKey: 'k:u2' }));
  });

  it('notifyAdmins reaches every active Admin and never throws', async () => {
    const query = jest.fn().mockResolvedValueOnce([{ id: 'ad1' }]).mockRejectedValueOnce(new Error('db down'));
    (repo as unknown as { manager: unknown }).manager = { query };
    await service.notifyAdmins({ type: 'T', title: 't', body: 'b' });
    expect(qb.values).toHaveBeenCalledWith(expect.objectContaining({ userId: 'ad1' }));
    await expect(service.notifyAdmins({ type: 'T', title: 't', body: 'b' })).resolves.toBeUndefined();
  });

  it('list filters unread only on request', async () => {
    await service.list('u1', true);
    expect(repo.find).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: 'u1', readAt: IsNull() } }));
    await service.list('u1', false);
    expect(repo.find).toHaveBeenLastCalledWith(expect.objectContaining({ where: { userId: 'u1' } }));
  });

  it('markRead only touches the user own notification (404 otherwise)', async () => {
    repo.update.mockResolvedValue({ affected: 0 });
    await expect(service.markRead('u1', 'n-of-someone-else')).rejects.toBeInstanceOf(NotFoundException);
    expect(repo.update).toHaveBeenCalledWith({ id: 'n-of-someone-else', userId: 'u1' }, { readAt: expect.any(Date) });
  });
});
