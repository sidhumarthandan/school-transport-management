import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthTokenPayload } from '../common/types/auth.types';
import { TransportService } from './transport.service';

@Controller('api/transport')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TransportController {
  constructor(private readonly transportService: TransportService) {}

  @Get('attendant/dashboard')
  @Roles('attendant', 'driver', 'admin')
  getStaffDashboard(
    @CurrentUser() user: AuthTokenPayload,
    @Query('tripType') tripType?: string
  ) {
    return this.transportService.getStaffDashboard(user, tripType);
  }

  @Get('attendant/requests')
  @Roles('attendant', 'driver', 'admin')
  getAttendantRequests(@CurrentUser() user: AuthTokenPayload) {
    return this.transportService.getAttendantRequests(user);
  }

  @Patch('attendant/students/:studentId/attendance')
  @Roles('attendant', 'driver', 'admin')
  updateStudentAttendance(
    @CurrentUser() user: AuthTokenPayload,
    @Param('studentId') studentId: string,
    @Body() body: unknown
  ) {
    return this.transportService.updateStudentAttendance(user, studentId, body);
  }

  @Post('attendant/attendance/bulk')
  @Roles('attendant', 'driver', 'admin')
  bulkAttendance(@CurrentUser() user: AuthTokenPayload, @Body() body: unknown) {
    return this.transportService.bulkAttendance(user, body);
  }

  @Get('sos')
  @Roles('attendant', 'driver', 'admin')
  listSos(@CurrentUser() user: AuthTokenPayload) {
    return this.transportService.listSos(user);
  }

  @Post('sos')
  @Roles('attendant', 'driver', 'admin')
  createSos(@CurrentUser() user: AuthTokenPayload, @Body() body: unknown) {
    return this.transportService.createSos(user, body);
  }

  @Patch('sos/:id/resolve')
  @Roles('attendant', 'driver', 'admin')
  resolveSos(@CurrentUser() user: AuthTokenPayload, @Param('id') id: string) {
    return this.transportService.resolveSos(user, id);
  }
}
