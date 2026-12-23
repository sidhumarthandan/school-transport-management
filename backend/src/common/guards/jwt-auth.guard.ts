import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { API_MESSAGES } from '../constants/api.constants';
import { SECURITY_CONFIG } from '../constants/domain.constants';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { AuthenticatedRequest, AuthTokenPayload } from '../types/auth.types';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') {
      return true;
    }

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException(API_MESSAGES.AUTH_REQUIRED);
    }

    const token = authHeader.slice('Bearer '.length).trim();
    const secret =
      this.configService.get<string>('JWT_SECRET') || SECURITY_CONFIG.DEV_JWT_FALLBACK;

    try {
      const payload = await this.jwtService.verifyAsync<AuthTokenPayload>(token, { secret });
      request.user = payload;
      return true;
    } catch {
      throw new UnauthorizedException(API_MESSAGES.INVALID_TOKEN);
    }
  }
}
