import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { API_ROUTES, AUTH_ROUTES } from '../../common/constants/api.constants';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { SkipResponseWrap } from '../../common/decorators/skip-response-wrap.decorator';
import { AuthTokenPayload } from '../../common/types/auth.types';
import { AuthService } from './auth.service';
import {
  ForgotPasswordDto,
  LoginDto,
  ResetPasswordDto,
  SwitchRoleDto,
} from './dto/auth.dto';

@SkipResponseWrap()
@Controller(API_ROUTES.AUTH)
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post(AUTH_ROUTES.LOGIN)
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Public()
  @Post(AUTH_ROUTES.FORGOT_PASSWORD)
  @HttpCode(HttpStatus.OK)
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  @Public()
  @Post(AUTH_ROUTES.RESET_PASSWORD)
  @HttpCode(HttpStatus.OK)
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @Get(AUTH_ROUTES.ME)
  getMe(@CurrentUser() user: AuthTokenPayload) {
    return this.authService.getMe(user);
  }

  @Post(AUTH_ROUTES.SWITCH_ROLE)
  @HttpCode(HttpStatus.OK)
  switchRole(@CurrentUser() user: AuthTokenPayload, @Body() dto: SwitchRoleDto) {
    return this.authService.switchRole(user, dto);
  }
}
