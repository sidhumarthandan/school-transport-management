import { Controller, Get, Param, Query } from '@nestjs/common';
import { API_MESSAGES, API_ROUTES, PARENT_ROUTES } from '../../common/constants/api.constants';
import { USER_ROLES } from '../../common/constants/domain.constants';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthTokenPayload } from '../../common/types/auth.types';
import { ChildIdParamDto, TripQueryDto } from './dto/tracking.dto';
import { TrackingService } from './tracking.service';

@Roles(USER_ROLES.PARENT)
@Controller(API_ROUTES.PARENT)
export class TrackingController {
  constructor(private readonly trackingService: TrackingService) {}

  @ResponseMessage(API_MESSAGES.CHILD_TRACKING_SUCCESS)
  @Get(PARENT_ROUTES.CHILD_TRACKING)
  getChildTracking(
    @CurrentUser() user: AuthTokenPayload,
    @Param() params: ChildIdParamDto
  ) {
    return this.trackingService.getChildTrackingData(
      user.userId,
      user.schoolId,
      params.childId
    );
  }

  @ResponseMessage(API_MESSAGES.CHILD_TRIP_SUCCESS)
  @Get(PARENT_ROUTES.CHILD_TRIP)
  getChildTrip(
    @CurrentUser() user: AuthTokenPayload,
    @Param() params: ChildIdParamDto,
    @Query() query: TripQueryDto
  ) {
    return this.trackingService.getChildTripData(
      user.userId,
      user.schoolId,
      params.childId,
      query.tripId
    );
  }
}
