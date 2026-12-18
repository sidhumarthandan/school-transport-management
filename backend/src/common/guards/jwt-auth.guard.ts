import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import jwt from 'jsonwebtoken';
import { ALLOW_PENDING_PASSWORD_KEY } from '../decorators/auth.decorators';
import { AuthenticatedRequest, AuthTokenPayload } from '../types/auth.types';

export function getJwtSecret(): string {
  return process.env.JWT_SECRET || 'school-transport-dev-jwt-secret-change-in-prod';
}

export function signAuthToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as jwt.SignOptions['expiresIn'],
  });
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Authentication required');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    try {
      const decoded = jwt.verify(token, getJwtSecret()) as AuthTokenPayload;
      if (!decoded?.role) {
        throw new UnauthorizedException('Session expired. Please sign in again.');
      }
      request.user = decoded;
    } catch {
      throw new UnauthorizedException('Invalid or expired session token');
    }

    const allowPendingPassword = this.reflector.getAllAndOverride<boolean>(
      ALLOW_PENDING_PASSWORD_KEY,
      [context.getHandler(), context.getClass()]
    );

    if (!allowPendingPassword && request.user.mustChangePassword) {
      throw new ForbiddenException({
        message: 'First-time login requires email code verification and password change.',
        code: 'PASSWORD_CHANGE_REQUIRED',
      });
    }

    return true;
  }
}
