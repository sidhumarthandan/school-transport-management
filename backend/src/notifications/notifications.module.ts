import { Global, Module } from '@nestjs/common';
import { AdminAnnouncementsController } from './admin-announcements.controller';
import { FcmPushProvider } from './fcm-push.provider';
import { NotificationsService } from './notifications.service';
import { ParentNotificationsController } from './parent-notifications.controller';

@Global()
@Module({
  controllers: [ParentNotificationsController, AdminAnnouncementsController],
  providers: [FcmPushProvider, NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
