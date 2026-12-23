import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthTokenPayload } from '../common/types/auth.types';
import { buildApiSuccess } from '../common/utils/api-response.util';
import { parseZod } from '../common/utils/zod';
import {
  PARENT_API_MESSAGES,
  PARENT_TRACKING_ROUTES,
} from '../constants/api.constants';
import { USER_ROLES } from '../constants/domain.constants';
import { TrackingService } from './tracking.service';

const childParamsSchema = z.object({
  childId: z.coerce.number().int().positive(PARENT_API_MESSAGES.INVALID_CHILD_ID),
});

const tripQuerySchema = z.object({
  tripId: z.coerce.number().int().positive(PARENT_API_MESSAGES.INVALID_TRIP_ID).optional(),
});

@Controller(PARENT_TRACKING_ROUTES.BASE)
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(USER_ROLES.PARENT)
export class TrackingController {
  constructor(private readonly trackingService: TrackingService) {}

  @Get(PARENT_TRACKING_ROUTES.CHILD_TRACKING)
  async getChildTracking(
    @CurrentUser() user: AuthTokenPayload,
    @Param() rawParams: unknown
  ) {
    const params = parseZod(childParamsSchema, rawParams, PARENT_API_MESSAGES.INVALID_CHILD_ID);
    const data = await this.trackingService.getChildTrackingData(
      user.userId,
      user.schoolId,
      params.childId
    );
    return buildApiSuccess(data, PARENT_API_MESSAGES.CHILD_TRACKING_SUCCESS);
  }

  @Get(PARENT_TRACKING_ROUTES.CHILD_TRIP)
  async getChildTrip(
    @CurrentUser() user: AuthTokenPayload,
    @Param() rawParams: unknown,
    @Query() rawQuery: unknown
  ) {
    const params = parseZod(childParamsSchema, rawParams, PARENT_API_MESSAGES.INVALID_CHILD_ID);
    const query = parseZod(tripQuerySchema, rawQuery, PARENT_API_MESSAGES.INVALID_TRIP_ID);
    const data = await this.trackingService.getChildTripData(
      user.userId,
      user.schoolId,
      params.childId,
      query.tripId
    );
    return buildApiSuccess(data, PARENT_API_MESSAGES.CHILD_TRIP_SUCCESS);
  }
}
