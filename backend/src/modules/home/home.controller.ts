import { Controller, Get } from '@nestjs/common';
import { API_MESSAGES, API_ROUTES, HOME_ROUTES } from '../../common/constants/api.constants';
import { USER_ROLES } from '../../common/constants/domain.constants';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { SkipResponseWrap } from '../../common/decorators/skip-response-wrap.decorator';
import { AuthTokenPayload } from '../../common/types/auth.types';
import { HomeService } from './home.service';

@Controller(API_ROUTES.HOME)
export class HomeController {
  constructor(private readonly homeService: HomeService) {}

  @Roles(USER_ROLES.ADMIN)
  @SkipResponseWrap()
  @Get(HOME_ROUTES.ADMIN)
  getAdminHome(@CurrentUser() user: AuthTokenPayload) {
    return this.homeService.getAdminHome(user.schoolId);
  }

  @Roles(USER_ROLES.DRIVER)
  @SkipResponseWrap()
  @Get(HOME_ROUTES.DRIVER)
  getDriverHome(@CurrentUser() user: AuthTokenPayload) {
    return this.homeService.getDriverHome(user.userId);
  }

  @Roles(USER_ROLES.ATTENDANT)
  @SkipResponseWrap()
  @Get(HOME_ROUTES.ATTENDANT)
  getAttendantHome(@CurrentUser() user: AuthTokenPayload) {
    return this.homeService.getAttendantHome(user.userId);
  }

  @Roles(USER_ROLES.PARENT)
  @ResponseMessage(API_MESSAGES.PARENT_HOME_SUCCESS)
  @Get(HOME_ROUTES.PARENT)
  getParentHome(@CurrentUser() user: AuthTokenPayload) {
    return this.homeService.getParentHome(user.userId, user.schoolId);
  }
}
