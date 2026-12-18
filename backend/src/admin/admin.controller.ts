import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthTokenPayload } from '../common/types/auth.types';
import { AdminService } from './admin.service';

@Controller('api/admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('users')
  listUsers(@CurrentUser() user: AuthTokenPayload) {
    return this.adminService.listUsers(user.schoolId);
  }

  @Post('users')
  createUser(@CurrentUser() user: AuthTokenPayload, @Body() body: unknown) {
    return this.adminService.createUser(user, body);
  }

  @Patch('users/:id')
  updateUser(
    @CurrentUser() user: AuthTokenPayload,
    @Param('id') id: string,
    @Body() body: unknown
  ) {
    return this.adminService.updateUser(user, id, body);
  }

  @Patch('users/:id/status')
  updateStatus(
    @CurrentUser() user: AuthTokenPayload,
    @Param('id') id: string,
    @Body() body: unknown
  ) {
    return this.adminService.updateStatus(user, id, body);
  }

  @Post('users/:id/resend-temp-password')
  @HttpCode(HttpStatus.OK)
  resendTempPassword(@CurrentUser() user: AuthTokenPayload, @Param('id') id: string) {
    return this.adminService.resendTempPassword(user, id);
  }

  @Delete('users/:id')
  deleteUser(@CurrentUser() user: AuthTokenPayload, @Param('id') id: string) {
    return this.adminService.deleteUser(user, id);
  }
}
