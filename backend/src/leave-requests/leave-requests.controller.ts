import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthTokenPayload } from '../common/types/auth.types';
import { buildApiSuccess } from '../common/utils/api-response.util';
import { parseZod } from '../common/utils/zod';
import {
  PARENT_API_MESSAGES,
  PARENT_LEAVE_ROUTES,
} from '../constants/api.constants';
import { USER_ROLES } from '../constants/domain.constants';
import { LeaveRequestsService } from './leave-requests.service';

const listQuerySchema = z.object({
  childId: z.coerce.number().int().positive(PARENT_API_MESSAGES.INVALID_CHILD_ID).optional(),
});

const requestParamsSchema = z.object({
  requestId: z.coerce.number().int().positive(PARENT_API_MESSAGES.INVALID_REQUEST_ID),
});

@Controller(PARENT_LEAVE_ROUTES.BASE)
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(USER_ROLES.PARENT)
export class LeaveRequestsController {
  constructor(private readonly leaveRequestsService: LeaveRequestsService) {}

  @Get()
  async listLeaveRequests(
    @CurrentUser() user: AuthTokenPayload,
    @Query() rawQuery: unknown
  ) {
    const query = parseZod(listQuerySchema, rawQuery, PARENT_API_MESSAGES.INVALID_CHILD_ID);
    const data = await this.leaveRequestsService.listLeaveRequests(
      user.userId,
      user.schoolId,
      query.childId
    );
    return buildApiSuccess(data, PARENT_API_MESSAGES.LEAVE_LIST_SUCCESS);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createLeaveRequest(
    @CurrentUser() user: AuthTokenPayload,
    @Body() body: unknown
  ) {
    const data = await this.leaveRequestsService.createLeaveRequest(
      user.userId,
      user.schoolId,
      body
    );
    return buildApiSuccess(data, PARENT_API_MESSAGES.LEAVE_CREATE_SUCCESS);
  }

  @Patch(PARENT_LEAVE_ROUTES.CANCEL)
  async cancelLeaveRequest(
    @CurrentUser() user: AuthTokenPayload,
    @Param() rawParams: unknown
  ) {
    const params = parseZod(
      requestParamsSchema,
      rawParams,
      PARENT_API_MESSAGES.INVALID_REQUEST_ID
    );
    const data = await this.leaveRequestsService.cancelLeaveRequest(
      user.userId,
      user.schoolId,
      params.requestId
    );
    return buildApiSuccess(data, PARENT_API_MESSAGES.LEAVE_CANCEL_SUCCESS);
  }
}
