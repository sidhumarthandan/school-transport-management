import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { API_MESSAGES } from '../constants/api.constants';
import { UserRole } from '../constants/domain.constants';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { AuthenticatedRequest } from '../types/auth.types';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') {
      return true;
    }

    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.user) {
      throw new UnauthorizedException(API_MESSAGES.AUTH_REQUIRED);
    }

    const hasRole = requiredRoles.some((role) => request.user!.roles.includes(role));
    if (!hasRole) {
      throw new ForbiddenException(API_MESSAGES.ROLE_ACCESS_DENIED(requiredRoles[0]));
    }

    return true;
  }
}
