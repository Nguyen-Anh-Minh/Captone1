import { Module } from '@nestjs/common';
import { ApplicationsModule } from '../../applications/applications.module';
import { CvsModule } from '../../cvs/cvs.module';
import { NotificationsModule } from '../notifications.module';
import { NotificationEventsConsumer } from './notification-events.consumer';
import { NotificationRemindersJob } from './notification-reminders.job';

/**
 * Kept apart from NotificationsModule: it depends on modules (applications) that
 * themselves import NotificationsModule, so merging them would create a cycle.
 */
@Module({
  imports: [NotificationsModule, CvsModule, ApplicationsModule],
  providers: [NotificationEventsConsumer, NotificationRemindersJob],
})
export class NotificationEventsModule {}
