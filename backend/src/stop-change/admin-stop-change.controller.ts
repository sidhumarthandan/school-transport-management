import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthTokenPayload } from '../common/types/auth.types';
import { parseZod } from '../common/utils/zod';
import {
  ADMIN_STOP_CHANGE_ROUTES,
  PARENT_API_MESSAGES,
} from '../constants/api.constants';
import {
  TRANSPORT_REQUEST_STATUSES,
  USER_ROLES,
} from '../constants/domain.constants';
import { StopChangeService } from './stop-change.service';

const adminListQuerySchema = z.object({
  status: z
    .enum([
      TRANSPORT_REQUEST_STATUSES.PENDING,
      TRANSPORT_REQUEST_STATUSES.APPROVED,
      TRANSPORT_REQUEST_STATUSES.REJECTED,
      TRANSPORT_REQUEST_STATUSES.CANCELLED,
    ])
    .optional(),
});

const requestParamsSchema = z.object({
  requestId: z.coerce.number().int().positive(PARENT_API_MESSAGES.INVALID_REQUEST_ID),
});

@Controller(ADMIN_STOP_CHANGE_ROUTES.BASE)
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(USER_ROLES.ADMIN)
export class AdminStopChangeController {
  constructor(private readonly stopChangeService: StopChangeService) {}

  @Get()
  listSchoolStopChangeRequests(
    @CurrentUser() user: AuthTokenPayload,
    @Query() rawQuery: unknown
  ) {
    const query = parseZod(
      adminListQuerySchema,
      rawQuery,
      PARENT_API_MESSAGES.INVALID_STOP_CHANGE_PAYLOAD
    );
    return this.stopChangeService.listForAdmin(user.schoolId, query.status);
  }

  @Patch(ADMIN_STOP_CHANGE_ROUTES.REVIEW)
  reviewStopChangeRequest(
    @CurrentUser() user: AuthTokenPayload,
    @Param() rawParams: unknown,
    @Body() body: unknown
  ) {
    const params = parseZod(
      requestParamsSchema,
      rawParams,
      PARENT_API_MESSAGES.INVALID_REQUEST_ID
    );
    return this.stopChangeService.reviewForAdmin(
      user.userId,
      user.schoolId,
      params.requestId,
      body
    );
  }
}
