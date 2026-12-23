import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { RowDataPacket } from 'mysql2';
import { API_MESSAGES } from '../../common/constants/api.constants';
import { SECURITY_CONFIG, UserRole } from '../../common/constants/domain.constants';
import { AuthTokenPayload } from '../../common/types/auth.types';
import { DatabaseService } from '../../database/database.service';
import { AUTH_QUERIES } from './auth.queries';
import { ForgotPasswordDto, LoginDto, ResetPasswordDto, SwitchRoleDto } from './dto/auth.dto';

interface UserRow extends RowDataPacket {
  id: number;
  school_id: number;
  full_name: string;
  email: string;
  phone: string;
  password_hash: string;
  is_active: number;
  school_name: string;
  campus_name: string;
}

interface RoleRow extends RowDataPacket {
  role: UserRole;
  is_primary: number;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DatabaseService,
    private readonly jwtService: JwtService
  ) {}

  private async findUserByIdentifier(identifier: string): Promise<UserRow | null> {
    const rows = await this.db.query<UserRow[]>(AUTH_QUERIES.FIND_USER_BY_IDENTIFIER, [
      identifier,
      identifier,
    ]);
    return rows[0] ?? null;
  }

  private async getUserRoles(userId: number): Promise<UserRole[]> {
    const rows = await this.db.query<RoleRow[]>(AUTH_QUERIES.GET_USER_ROLES, [userId]);
    return rows.map((r) => r.role);
  }

  private mapPublicUser(user: UserRow, roles: UserRole[], activeRole: UserRole) {
    return {
      id: user.id,
      fullName: user.full_name,
      email: user.email,
      phone: user.phone,
      schoolId: user.school_id,
      schoolName: user.school_name,
      campusName: user.campus_name,
      roles,
      activeRole,
    };
  }

  async login(dto: LoginDto) {
    const user = await this.findUserByIdentifier(dto.identifier);
    if (!user || !user.is_active) {
      throw new UnauthorizedException(API_MESSAGES.INVALID_CREDENTIALS);
    }

    const passwordMatches = await bcrypt.compare(dto.password, user.password_hash);
    if (!passwordMatches) {
      throw new UnauthorizedException(API_MESSAGES.INVALID_CREDENTIALS);
    }

    const roles = await this.getUserRoles(user.id);
    if (roles.length === 0) {
      throw new ForbiddenException(API_MESSAGES.NO_ROLES_ASSIGNED);
    }

    const activeRole = roles[0];
    const tokenPayload: AuthTokenPayload = {
      userId: user.id,
      schoolId: user.school_id,
      email: user.email,
      roles,
      activeRole,
    };
    const token = await this.jwtService.signAsync(tokenPayload);

    return {
      token,
      user: this.mapPublicUser(user, roles, activeRole),
    };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const user = await this.findUserByIdentifier(dto.identifier);
    let devResetCode: string | undefined;

    if (user && user.is_active) {
      const code = String(
        crypto.randomInt(SECURITY_CONFIG.RESET_CODE_MIN, SECURITY_CONFIG.RESET_CODE_MAX)
      );
      await this.db.query(AUTH_QUERIES.INVALIDATE_ACTIVE_RESETS, [user.id]);
      await this.db.query(AUTH_QUERIES.INSERT_PASSWORD_RESET, [
        user.id,
        code,
        SECURITY_CONFIG.RESET_CODE_TTL_MINUTES,
      ]);

      if (process.env.NODE_ENV !== 'production') {
        devResetCode = code;
      }
    }

    return {
      message: API_MESSAGES.FORGOT_PASSWORD_SENT,
      ...(devResetCode ? { devResetCode } : {}),
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const user = await this.findUserByIdentifier(dto.identifier);
    if (!user) {
      throw new BadRequestException(API_MESSAGES.INVALID_RESET_ACCOUNT);
    }

    const resetRows = await this.db.query<RowDataPacket[]>(AUTH_QUERIES.FIND_VALID_RESET, [
      user.id,
      dto.resetCode,
    ]);
    if (resetRows.length === 0) {
      throw new BadRequestException(API_MESSAGES.RESET_CODE_EXPIRED);
    }

    const newHash = await bcrypt.hash(dto.newPassword, SECURITY_CONFIG.BCRYPT_SALT_ROUNDS);
    await this.db.query(AUTH_QUERIES.UPDATE_USER_PASSWORD, [newHash, user.id]);
    await this.db.query(AUTH_QUERIES.MARK_RESET_USED, [resetRows[0].id]);

    return {
      message: API_MESSAGES.PASSWORD_RESET_SUCCESS,
    };
  }

  async getMe(currentUser: AuthTokenPayload) {
    const rows = await this.db.query<UserRow[]>(AUTH_QUERIES.FIND_USER_BY_ID, [
      currentUser.userId,
    ]);
    const user = rows[0];
    if (!user || !user.is_active) {
      throw new UnauthorizedException(API_MESSAGES.USER_UNAVAILABLE);
    }

    const roles = await this.getUserRoles(user.id);
    const activeRole = roles.includes(currentUser.activeRole)
      ? currentUser.activeRole
      : roles[0];

    return {
      user: this.mapPublicUser(user, roles, activeRole),
    };
  }

  async switchRole(currentUser: AuthTokenPayload, dto: SwitchRoleDto) {
    const roles = await this.getUserRoles(currentUser.userId);
    if (!roles.includes(dto.role)) {
      throw new ForbiddenException(API_MESSAGES.ROLE_NOT_AUTHORIZED);
    }

    const tokenPayload: AuthTokenPayload = {
      userId: currentUser.userId,
      schoolId: currentUser.schoolId,
      email: currentUser.email,
      roles,
      activeRole: dto.role,
    };
    const token = await this.jwtService.signAsync(tokenPayload);

    return {
      token,
      activeRole: dto.role,
    };
  }
}
