import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthTokenPayload } from '../common/types/auth.types';
import { buildApiSuccess } from '../common/utils/api-response.util';
import {
  PARENT_API_MESSAGES,
  PARENT_ATTENDANCE_ROUTES,
} from '../constants/api.constants';
import { USER_ROLES } from '../constants/domain.constants';
import { AttendanceService } from './attendance.service';

@Controller(PARENT_ATTENDANCE_ROUTES.BASE)
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(USER_ROLES.PARENT)
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Get()
  async getAttendanceHistory(
    @CurrentUser() user: AuthTokenPayload,
    @Query('childId') childId?: string,
    @Query('direction') direction?: string,
    @Query('limit') limit?: string
  ) {
    const data = await this.attendanceService.getParentAttendanceHistory(
      user.userId,
      user.schoolId,
      { childId, direction, limit }
    );
    return buildApiSuccess(data, PARENT_API_MESSAGES.ATTENDANCE_LIST_SUCCESS);
  }
}
