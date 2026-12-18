import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { AuthenticatedRequest, AuthTokenPayload, UserRole } from '../types/auth.types';

export const ROLES_KEY = 'roles';
export const ALLOW_PENDING_PASSWORD_KEY = 'allow_pending_password';

export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

export const AllowPendingPassword = () => SetMetadata(ALLOW_PENDING_PASSWORD_KEY, true);

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthTokenPayload => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    return request.user!;
  }
);
