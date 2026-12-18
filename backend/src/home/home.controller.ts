import { Controller, Get, UseGuards } from '@nestjs/common';
import { CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthTokenPayload } from '../common/types/auth.types';
import { HomeService } from './home.service';

@Controller('api/home')
@UseGuards(JwtAuthGuard, RolesGuard)
export class HomeController {
  constructor(private readonly homeService: HomeService) {}

  @Get('admin')
  @Roles('admin')
  getAdminHome(@CurrentUser() user: AuthTokenPayload) {
    return this.homeService.getAdminHome(user.schoolId);
  }

  @Get('driver')
  @Roles('driver')
  getDriverHome(@CurrentUser() user: AuthTokenPayload) {
    return this.homeService.getDriverHome(user.userId);
  }

  @Get('attendant')
  @Roles('attendant')
  getAttendantHome(@CurrentUser() user: AuthTokenPayload) {
    return this.homeService.getAttendantHome(user.userId);
  }

  @Get('parent')
  @Roles('parent')
  getParentHome(@CurrentUser() user: AuthTokenPayload) {
    return this.homeService.getParentHome(user.userId, user.schoolId);
  }
}
