import { Controller, Get, UseGuards } from '@nestjs/common';
import { CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthTokenPayload } from '../common/types/auth.types';
import { buildApiSuccess } from '../common/utils/api-response.util';
import { HOME_ROUTES, PARENT_API_MESSAGES } from '../constants/api.constants';
import { USER_ROLES } from '../constants/domain.constants';
import { HomeService } from './home.service';

@Controller(HOME_ROUTES.BASE)
@UseGuards(JwtAuthGuard, RolesGuard)
export class HomeController {
  constructor(private readonly homeService: HomeService) {}

  @Get(HOME_ROUTES.ADMIN)
  @Roles('admin')
  getAdminHome(@CurrentUser() user: AuthTokenPayload) {
    return this.homeService.getAdminHome(user.schoolId);
  }

  @Get(HOME_ROUTES.DRIVER)
  @Roles('driver')
  getDriverHome(@CurrentUser() user: AuthTokenPayload) {
    return this.homeService.getDriverHome(user.userId);
  }

  @Get(HOME_ROUTES.ATTENDANT)
  @Roles('attendant')
  getAttendantHome(@CurrentUser() user: AuthTokenPayload) {
    return this.homeService.getAttendantHome(user.userId);
  }

  @Get(HOME_ROUTES.PARENT)
  @Roles(USER_ROLES.PARENT)
  async getParentHome(@CurrentUser() user: AuthTokenPayload) {
    const data = await this.homeService.getParentHome(user.userId, user.schoolId);
    return buildApiSuccess(data, PARENT_API_MESSAGES.PARENT_HOME_SUCCESS);
  }
}
