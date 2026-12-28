import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthTokenPayload } from '../common/types/auth.types';
import { ADMIN_ANNOUNCEMENTS_ROUTES } from '../constants/api.constants';
import { USER_ROLES } from '../constants/domain.constants';
import { NotificationsService } from './notifications.service';

@Controller(ADMIN_ANNOUNCEMENTS_ROUTES.BASE)
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(USER_ROLES.ADMIN)
export class AdminAnnouncementsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  listAnnouncements(@CurrentUser() user: AuthTokenPayload) {
    return this.notificationsService.listAdminAnnouncements(user.schoolId);
  }

  @Post()
  sendAnnouncement(@CurrentUser() user: AuthTokenPayload, @Body() body: unknown) {
    return this.notificationsService.sendAdminAnnouncement(
      user.userId,
      user.schoolId,
      body
    );
  }
}
