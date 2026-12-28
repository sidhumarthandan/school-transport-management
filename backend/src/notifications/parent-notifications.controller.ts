import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthTokenPayload } from '../common/types/auth.types';
import { buildApiSuccess } from '../common/utils/api-response.util';
import { PARENT_API_MESSAGES, PARENT_NOTIFICATIONS_ROUTES } from '../constants/api.constants';
import { USER_ROLES } from '../constants/domain.constants';
import { NotificationsService } from './notifications.service';

@Controller(PARENT_NOTIFICATIONS_ROUTES.BASE)
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(USER_ROLES.PARENT)
export class ParentNotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get(PARENT_NOTIFICATIONS_ROUTES.ALERTS)
  async listAlerts(
    @CurrentUser() user: AuthTokenPayload,
    @Query('childId') childIdParam?: string
  ) {
    let childId: number | undefined;
    if (childIdParam !== undefined && childIdParam !== '') {
      childId = Number(childIdParam);
      if (!Number.isInteger(childId) || childId <= 0) {
        throw new BadRequestException(PARENT_API_MESSAGES.INVALID_CHILD_ID);
      }
    }

    const data = await this.notificationsService.listParentAlerts(
      user.userId,
      user.schoolId,
      childId
    );
    return buildApiSuccess(data, PARENT_API_MESSAGES.ALERTS_LIST_SUCCESS);
  }

  @Patch(PARENT_NOTIFICATIONS_ROUTES.ALERTS_READ_ALL)
  async markAllRead(@CurrentUser() user: AuthTokenPayload) {
    const data = await this.notificationsService.markAllAlertsRead(
      user.userId,
      user.schoolId
    );
    return buildApiSuccess(data, PARENT_API_MESSAGES.ALERTS_ALL_MARKED_READ);
  }

  @Patch(PARENT_NOTIFICATIONS_ROUTES.ALERT_READ)
  async markRead(
    @CurrentUser() user: AuthTokenPayload,
    @Param('alertId') alertIdParam: string
  ) {
    const alertId = Number(alertIdParam);
    if (!Number.isInteger(alertId) || alertId <= 0) {
      throw new BadRequestException(PARENT_API_MESSAGES.INVALID_ALERT_ID);
    }

    const data = await this.notificationsService.markAlertRead(
      user.userId,
      user.schoolId,
      alertId
    );
    return buildApiSuccess(data, PARENT_API_MESSAGES.ALERT_MARKED_READ);
  }

  @Get(PARENT_NOTIFICATIONS_ROUTES.PREFERENCES)
  async getPreferences(@CurrentUser() user: AuthTokenPayload) {
    const data = await this.notificationsService.getPreferences(
      user.userId,
      user.schoolId
    );
    return buildApiSuccess(data, PARENT_API_MESSAGES.NOTIFICATION_PREFS_FETCHED);
  }

  @Patch(PARENT_NOTIFICATIONS_ROUTES.PREFERENCES)
  async updatePreferences(
    @CurrentUser() user: AuthTokenPayload,
    @Body() body: unknown
  ) {
    const data = await this.notificationsService.updatePreferences(
      user.userId,
      user.schoolId,
      body
    );
    return buildApiSuccess(data, PARENT_API_MESSAGES.NOTIFICATION_PREFS_UPDATED);
  }

  @Post(PARENT_NOTIFICATIONS_ROUTES.DEVICE)
  async registerDevice(
    @CurrentUser() user: AuthTokenPayload,
    @Body() body: unknown
  ) {
    const data = await this.notificationsService.registerDevice(
      user.userId,
      user.schoolId,
      body
    );
    return buildApiSuccess(data, PARENT_API_MESSAGES.DEVICE_REGISTERED);
  }

  @Delete(PARENT_NOTIFICATIONS_ROUTES.DEVICE)
  async unregisterDevice(
    @CurrentUser() user: AuthTokenPayload,
    @Body() body: unknown
  ) {
    const data = await this.notificationsService.unregisterDevice(
      user.userId,
      user.schoolId,
      body
    );
    return buildApiSuccess(data, PARENT_API_MESSAGES.DEVICE_UNREGISTERED);
  }
}
