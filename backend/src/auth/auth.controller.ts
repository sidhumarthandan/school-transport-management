import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { AllowPendingPassword, CurrentUser } from '../common/decorators/auth.decorators';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AuthTokenPayload } from '../common/types/auth.types';
import { AuthService } from './auth.service';

@Controller('api/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() body: unknown) {
    return this.authService.login(body);
  }

  @Post('send-first-change-code')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @AllowPendingPassword()
  sendFirstChangeCode(@CurrentUser() user: AuthTokenPayload) {
    return this.authService.sendFirstChangeCode(user);
  }

  @Post('change-first-password')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @AllowPendingPassword()
  changeFirstPassword(@CurrentUser() user: AuthTokenPayload, @Body() body: unknown) {
    return this.authService.changeFirstPassword(user, body);
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  forgotPassword(@Body() body: unknown) {
    return this.authService.forgotPassword(body);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  resetPassword(@Body() body: unknown) {
    return this.authService.resetPassword(body);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @AllowPendingPassword()
  getMe(@CurrentUser() user: AuthTokenPayload) {
    return this.authService.getMe(user);
  }

  @Post('switch-role')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  switchRole(@CurrentUser() user: AuthTokenPayload, @Body() body: unknown) {
    return this.authService.switchRole(user, body);
  }
}
