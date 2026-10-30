import { Module } from '@nestjs/common';
import { ApplicationsModule } from '../../applications/applications.module';
import { CvsModule } from '../../cvs/cvs.module';
import { NotificationsModule } from '../notifications.module';
import { NotificationEventsConsumer } from './notification-events.consumer';

/**
 * Kept apart from NotificationsModule: it depends on modules (applications) that
 * themselves import NotificationsModule, so merging them would create a cycle.
 */
@Module({
  imports: [NotificationsModule, CvsModule, ApplicationsModule],
  providers: [NotificationEventsConsumer],
})
export class NotificationEventsModule {}
