import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthTokenPayload } from '../common/types/auth.types';
import { AdminDriversService } from './admin-drivers.service';

@Controller('api/admin/drivers')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class AdminDriversController {
  constructor(private readonly driversService: AdminDriversService) {}

  @Get()
  listDrivers(@CurrentUser() user: AuthTokenPayload) {
    return this.driversService.listDrivers(user.schoolId);
  }

  @Post()
  createDriver(@CurrentUser() user: AuthTokenPayload, @Body() body: unknown) {
    return this.driversService.createDriver(user, body);
  }

  @Patch(':id')
  updateDriver(
    @CurrentUser() user: AuthTokenPayload,
    @Param('id') id: string,
    @Body() body: unknown
  ) {
    return this.driversService.updateDriver(user.schoolId, id, body);
  }

  @Patch(':id/assign-bus')
  assignBus(
    @CurrentUser() user: AuthTokenPayload,
    @Param('id') id: string,
    @Body() body: unknown
  ) {
    return this.driversService.assignBus(user.schoolId, id, body);
  }

  @Delete(':id')
  deleteDriver(@CurrentUser() user: AuthTokenPayload, @Param('id') id: string) {
    return this.driversService.deleteDriver(user.schoolId, id);
  }
}
