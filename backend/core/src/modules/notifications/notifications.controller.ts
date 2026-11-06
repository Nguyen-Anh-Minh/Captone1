import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { AuthUser, CurrentUser } from '../../common/auth';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly svc: NotificationsService) {}

  @Get() list(@CurrentUser() u: AuthUser, @Query('unread') unread?: string) { return this.svc.list(u.id, unread === 'true'); }

  @Get('unread-count') unreadCount(@CurrentUser() u: AuthUser) { return this.svc.unreadCount(u.id); }

  @Post('read-all') @HttpCode(204)
  readAll(@CurrentUser() u: AuthUser) { return this.svc.markAllRead(u.id); }

  @Patch(':id/read') @HttpCode(204)
  read(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.svc.markRead(u.id, id); }
}
