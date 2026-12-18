import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { RowDataPacket } from 'mysql2';
import { z } from 'zod';
import { signAuthToken } from '../common/guards/jwt-auth.guard';
import { AuthTokenPayload, UserRole } from '../common/types/auth.types';
import { parseZod } from '../common/utils/zod';
import { DatabaseService } from '../database/database.service';
import { MailService } from '../mail/mail.service';

const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'Email or phone is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const forgotSchema = z.object({
  identifier: z.string().trim().min(3, 'Email or phone is required'),
});

const resetSchema = z.object({
  identifier: z.string().trim().min(3, 'Email or phone is required'),
  resetCode: z.string().trim().length(6, 'Enter the 6-digit reset code'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
});

const firstPasswordChangeSchema = z.object({
  code: z.string().trim().length(6, 'Enter the 6-digit verification code sent to your email'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
});

const switchRoleSchema = z.object({
  role: z.enum(['admin', 'driver', 'attendant', 'parent']),
});

interface UserRow extends RowDataPacket {
  id: number;
  school_id: number;
  full_name: string;
  email: string;
  phone: string;
  password_hash: string;
  must_change_password: number;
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
    private readonly mailService: MailService
  ) {}

  private async findUserByIdentifier(identifier: string): Promise<UserRow | null> {
    const rows = await this.db.query<UserRow[]>(
      `SELECT u.id, u.school_id, u.full_name, u.email, u.phone, u.password_hash,
              u.must_change_password, u.is_active, s.name AS school_name, s.campus_name
       FROM users u
       JOIN schools s ON s.id = u.school_id
       WHERE (LOWER(u.email) = LOWER(?) OR u.phone = ?)
       LIMIT 1`,
      [identifier, identifier]
    );
    return rows[0] ?? null;
  }

  private async findUserById(userId: number): Promise<UserRow | null> {
    const rows = await this.db.query<UserRow[]>(
      `SELECT u.id, u.school_id, u.full_name, u.email, u.phone, u.password_hash,
              u.must_change_password, u.is_active, s.name AS school_name, s.campus_name
       FROM users u
       JOIN schools s ON s.id = u.school_id
       WHERE u.id = ? LIMIT 1`,
      [userId]
    );
    return rows[0] ?? null;
  }

  private async getUserRoles(userId: number): Promise<UserRole[]> {
    const rows = await this.db.query<RoleRow[]>(
      'SELECT role, is_primary FROM user_roles WHERE user_id = ? ORDER BY is_primary DESC, id ASC',
      [userId]
    );
    return rows.map((r) => r.role);
  }

  private serializeUser(user: UserRow, roles: UserRole[], activeRole: UserRole) {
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
      mustChangePassword: Boolean(user.must_change_password),
    };
  }

  private async issueAndEmailCode(
    user: UserRow,
    purpose: 'first_login' | 'password_reset'
  ): Promise<{ emailSent: boolean; emailWarning?: string; devCode?: string }> {
    const code = String(crypto.randomInt(100000, 999999));

    await this.db.execute(
      'UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND purpose = ? AND used_at IS NULL',
      [user.id, purpose]
    );

    await this.db.execute(
      'INSERT INTO password_resets (user_id, reset_code, purpose, expires_at) VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL 15 MINUTE))',
      [user.id, code, purpose]
    );

    const mailResult = await this.mailService.sendVerificationCodeEmail({
      to: user.email,
      fullName: user.full_name,
      code,
      purpose,
    });

    const devCode =
      !mailResult.sent && process.env.NODE_ENV !== 'production' ? code : undefined;

    return {
      emailSent: mailResult.sent,
      ...(mailResult.reason ? { emailWarning: mailResult.reason } : {}),
      ...(devCode ? { devCode } : {}),
    };
  }

  async login(body: unknown) {
    const data = parseZod(loginSchema, body, 'Invalid credentials format');
    const user = await this.findUserByIdentifier(data.identifier);

    if (!user || !user.is_active) {
      throw new UnauthorizedException('Invalid email/phone or password');
    }

    const passwordMatches = await bcrypt.compare(data.password, user.password_hash);
    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid email/phone or password');
    }

    const roles = await this.getUserRoles(user.id);
    if (roles.length === 0) {
      throw new ForbiddenException('No authorized role assigned to this account');
    }

    const activeRole = roles[0];
    const mustChangePassword = Boolean(user.must_change_password);
    const token = signAuthToken({
      userId: user.id,
      schoolId: user.school_id,
      email: user.email,
      roles,
      activeRole,
      mustChangePassword,
    });

    let verification:
      | { codeSentTo: string; emailSent: boolean; emailWarning?: string; devVerificationCode?: string }
      | undefined;

    if (mustChangePassword) {
      const codeDispatch = await this.issueAndEmailCode(user, 'first_login');
      verification = {
        codeSentTo: user.email,
        emailSent: codeDispatch.emailSent,
        ...(codeDispatch.emailWarning ? { emailWarning: codeDispatch.emailWarning } : {}),
        ...(codeDispatch.devCode ? { devVerificationCode: codeDispatch.devCode } : {}),
      };
    }

    return {
      token,
      user: this.serializeUser(user, roles, activeRole),
      ...(verification ? { verification } : {}),
    };
  }

  async sendFirstChangeCode(currentUser: AuthTokenPayload) {
    const user = await this.findUserById(currentUser.userId);
    if (!user || !user.is_active) {
      throw new UnauthorizedException('User account unavailable');
    }

    const codeDispatch = await this.issueAndEmailCode(user, 'first_login');
    return {
      message: `A 6-digit verification code has been sent to ${user.email}.`,
      codeSentTo: user.email,
      emailSent: codeDispatch.emailSent,
      ...(codeDispatch.emailWarning ? { emailWarning: codeDispatch.emailWarning } : {}),
      ...(codeDispatch.devCode ? { devVerificationCode: codeDispatch.devCode } : {}),
    };
  }

  async changeFirstPassword(currentUser: AuthTokenPayload, body: unknown) {
    const data = parseZod(firstPasswordChangeSchema, body, 'Invalid password change request');
    const user = await this.findUserById(currentUser.userId);

    if (!user || !user.is_active) {
      throw new UnauthorizedException('User account unavailable');
    }

    const codeRows = await this.db.query<RowDataPacket[]>(
      `SELECT id FROM password_resets
       WHERE user_id = ? AND reset_code = ? AND purpose = 'first_login'
         AND used_at IS NULL AND expires_at > NOW()
       ORDER BY id DESC LIMIT 1`,
      [user.id, data.code]
    );

    if (codeRows.length === 0) {
      throw new BadRequestException('Verification code is invalid or expired');
    }

    const sameAsCurrent = await bcrypt.compare(data.newPassword, user.password_hash);
    if (sameAsCurrent) {
      throw new BadRequestException('New password must be different from your temporary password');
    }

    const newHash = await bcrypt.hash(data.newPassword, 10);
    await this.db.execute('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?', [
      newHash,
      user.id,
    ]);
    await this.db.execute('UPDATE password_resets SET used_at = NOW() WHERE id = ?', [codeRows[0].id]);

    const roles = await this.getUserRoles(user.id);
    const activeRole = roles.includes(currentUser.activeRole) ? currentUser.activeRole : roles[0];
    user.must_change_password = 0;

    const token = signAuthToken({
      userId: user.id,
      schoolId: user.school_id,
      email: user.email,
      roles,
      activeRole,
      mustChangePassword: false,
    });

    return {
      message: 'Password updated successfully.',
      token,
      user: this.serializeUser(user, roles, activeRole),
    };
  }

  async forgotPassword(body: unknown) {
    const data = parseZod(forgotSchema, body, 'Email or phone is required');
    const user = await this.findUserByIdentifier(data.identifier);

    let devResetCode: string | undefined;
    let emailSent = false;

    if (user && user.is_active) {
      const codeDispatch = await this.issueAndEmailCode(user, 'password_reset');
      emailSent = codeDispatch.emailSent;
      devResetCode = codeDispatch.devCode;
    }

    return {
      message: 'If an account matches that email or phone, a 6-digit reset code has been sent to its email.',
      emailSent,
      ...(devResetCode ? { devResetCode } : {}),
    };
  }

  async resetPassword(body: unknown) {
    const data = parseZod(resetSchema, body, 'Invalid reset request');
    const user = await this.findUserByIdentifier(data.identifier);

    if (!user) {
      throw new BadRequestException('Invalid reset code or account');
    }

    const resetRows = await this.db.query<RowDataPacket[]>(
      `SELECT id FROM password_resets
       WHERE user_id = ? AND reset_code = ? AND purpose = 'password_reset'
         AND used_at IS NULL AND expires_at > NOW()
       ORDER BY id DESC LIMIT 1`,
      [user.id, data.resetCode]
    );

    if (resetRows.length === 0) {
      throw new BadRequestException('Reset code is invalid or expired');
    }

    const newHash = await bcrypt.hash(data.newPassword, 10);
    await this.db.execute('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?', [
      newHash,
      user.id,
    ]);
    await this.db.execute('UPDATE password_resets SET used_at = NOW() WHERE id = ?', [resetRows[0].id]);

    return { message: 'Password has been reset successfully. You can now log in.' };
  }

  async getMe(currentUser: AuthTokenPayload) {
    const user = await this.findUserById(currentUser.userId);
    if (!user || !user.is_active) {
      throw new UnauthorizedException('User account unavailable');
    }

    const roles = await this.getUserRoles(user.id);
    const activeRole = roles.includes(currentUser.activeRole) ? currentUser.activeRole : roles[0];

    return {
      user: this.serializeUser(user, roles, activeRole),
    };
  }

  async switchRole(currentUser: AuthTokenPayload, body: unknown) {
    const data = parseZod(switchRoleSchema, body, 'Invalid role selected');
    const roles = await this.getUserRoles(currentUser.userId);

    if (!roles.includes(data.role)) {
      throw new ForbiddenException('You are not authorized for this role');
    }

    const token = signAuthToken({
      ...currentUser,
      roles,
      activeRole: data.role,
    });

    return { token, activeRole: data.role };
  }
}
