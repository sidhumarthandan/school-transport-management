import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthTokenPayload } from '../common/types/auth.types';
import { AdminTransportService } from './admin-transport.service';

@Controller('api/admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class AdminTransportController {
  constructor(private readonly transportService: AdminTransportService) {}

  @Get('staff-options')
  getStaffOptions(@CurrentUser() user: AuthTokenPayload) {
    return this.transportService.getStaffOptions(user.schoolId);
  }

  @Get('buses')
  listBusesAndRoutes(@CurrentUser() user: AuthTokenPayload) {
    return this.transportService.listBusesAndRoutes(user.schoolId);
  }

  @Get('buses/:id/details')
  getBusDetails(@CurrentUser() user: AuthTokenPayload, @Param('id') id: string) {
    return this.transportService.getBusDetails(user.schoolId, id);
  }

  @Post('buses')
  createBusAndRoute(@CurrentUser() user: AuthTokenPayload, @Body() body: unknown) {
    return this.transportService.createBusAndRoute(user.schoolId, body);
  }

  @Patch('buses/:id')
  updateBusAndRoute(
    @CurrentUser() user: AuthTokenPayload,
    @Param('id') id: string,
    @Body() body: unknown
  ) {
    return this.transportService.updateBusAndRoute(user.schoolId, id, body);
  }

  @Delete('buses/:id')
  deleteBusAndRoute(@CurrentUser() user: AuthTokenPayload, @Param('id') id: string) {
    return this.transportService.deleteBusAndRoute(user.schoolId, id);
  }

  @Get('students')
  listStudents(
    @CurrentUser() user: AuthTokenPayload,
    @Query('vehicleId') vehicleId?: string
  ) {
    return this.transportService.listStudents(user.schoolId, vehicleId);
  }

  @Post('students')
  createStudent(@CurrentUser() user: AuthTokenPayload, @Body() body: unknown) {
    return this.transportService.createStudent(user.schoolId, body);
  }

  @Patch('students/:id')
  updateStudent(
    @CurrentUser() user: AuthTokenPayload,
    @Param('id') id: string,
    @Body() body: unknown
  ) {
    return this.transportService.updateStudent(user.schoolId, id, body);
  }

  @Delete('students/:id')
  deleteStudent(@CurrentUser() user: AuthTokenPayload, @Param('id') id: string) {
    return this.transportService.deleteStudent(user.schoolId, id);
  }
}
