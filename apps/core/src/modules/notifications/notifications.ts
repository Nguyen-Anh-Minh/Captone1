import { Controller, Get, HttpCode, Injectable, Module, NotFoundException, OnApplicationBootstrap, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { AuthUser, CurrentUser } from '../../common/auth';
import { Application, Cv, CvVersion, JobPosting, Notification, User } from '../../entities';
import { MessagingService } from '../../infrastructure/messaging/messaging.service';

export interface NewNotification { userId: string; type: string; title: string; body: string; link?: string; dedupeKey?: string; }

@Injectable()
export class NotificationsService implements OnApplicationBootstrap {
  constructor(
    @InjectRepository(Notification) private readonly repo: Repository<Notification>,
    @InjectRepository(CvVersion) private readonly versions: Repository<CvVersion>,
    @InjectRepository(Application) private readonly apps: Repository<Application>,
    private readonly messaging: MessagingService,
  ) {}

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

  async markRead(userId: string, id: string) {
    const r = await this.repo.update({ id, userId }, { readAt: new Date() });
    if (!r.affected) throw new NotFoundException();
  }

  /** Event-driven notifications (ST-18). */
  async onApplicationBootstrap() {
    const subscribe = async () => {
      await this.messaging.subscribe('core.cv-parsed', 'cv.parsed', async (e) => {
        const v = await this.versions.findOne({ where: { id: e.cvVersionId }, relations: { cv: true } });
        if (!v) return;
        await this.notify({
          userId: v.cv.studentId, type: 'CV_PARSED',
          title: e.status === 'PARSED' ? 'Your CV has been analysed' : 'CV analysis failed',
          body: e.status === 'PARSED' ? `"${v.cv.name}" v${v.versionNo} is ready.` : 'Please check the file and upload it again.',
          link: `/cvs/${v.cvId}`, dedupeKey: `cv-parsed:${v.id}:${e.status}`,
        });
      });
      await this.messaging.subscribe('core.application-status', 'application.status_changed', async (e) => {
        const a = await this.apps.findOne({ where: { id: e.applicationId }, relations: { job: true } });
        if (!a) return;
        await this.notify({
          userId: a.studentId, type: 'APPLICATION_STATUS', title: 'Application updated',
          body: `Your application for "${a.job.title}" is now ${e.to}.`, link: '/applications',
          dedupeKey: `app:${a.id}:${e.to}:${e.eventId}`,
        });
      });
    };
    // Retry until RabbitMQ is reachable; the app keeps serving meanwhile.
    const attempt = () => subscribe().catch(() => setTimeout(attempt, 5000));
    attempt();
  }
}

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly svc: NotificationsService) {}
  @Get() list(@CurrentUser() u: AuthUser, @Query('unread') unread?: string) { return this.svc.list(u.id, unread === 'true'); }
  @Patch(':id/read') @HttpCode(204)
  read(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.svc.markRead(u.id, id); }
}

@Module({
  imports: [TypeOrmModule.forFeature([Notification, CvVersion, Cv, Application, JobPosting, User])],
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
