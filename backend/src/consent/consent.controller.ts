import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthTokenPayload } from '../common/types/auth.types';
import { buildApiSuccess } from '../common/utils/api-response.util';
import {
  PARENT_API_MESSAGES,
  PARENT_CONSENT_ROUTES,
} from '../constants/api.constants';
import { USER_ROLES } from '../constants/domain.constants';
import { ConsentService } from './consent.service';

@Controller(PARENT_CONSENT_ROUTES.BASE)
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(USER_ROLES.PARENT)
export class ConsentController {
  constructor(private readonly consentService: ConsentService) {}

  @Get()
  async getConsent(@CurrentUser() user: AuthTokenPayload) {
    const data = await this.consentService.getParentConsent(user.userId, user.schoolId);
    return buildApiSuccess(data, PARENT_API_MESSAGES.CONSENT_FETCHED);
  }

  @Post(PARENT_CONSENT_ROUTES.ACCEPT)
  @HttpCode(HttpStatus.OK)
  async acceptConsent(@CurrentUser() user: AuthTokenPayload, @Body() body: unknown) {
    const data = await this.consentService.acceptParentConsent(
      user.userId,
      user.schoolId,
      body
    );
    return buildApiSuccess(data, PARENT_API_MESSAGES.CONSENT_ACCEPTED);
  }

  @Post(PARENT_CONSENT_ROUTES.WITHDRAW)
  @HttpCode(HttpStatus.OK)
  async withdrawConsent(@CurrentUser() user: AuthTokenPayload, @Body() body: unknown) {
    const data = await this.consentService.withdrawParentConsent(
      user.userId,
      user.schoolId,
      body
    );
    return buildApiSuccess(data, PARENT_API_MESSAGES.CONSENT_WITHDRAWN);
  }
}
