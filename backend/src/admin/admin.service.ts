import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { z } from 'zod';
import { AuthTokenPayload, UserRole } from '../common/types/auth.types';
import { parseZod } from '../common/utils/zod';
import { DatabaseService } from '../database/database.service';
import { MailService } from '../mail/mail.service';

const roleEnum = z.enum(['admin', 'driver', 'attendant', 'parent'], {
  error: 'Role must be admin, driver, attendant, or parent',
});

const createUserSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email address is required').max(160),
  phone: z.string().trim().min(6, 'Valid phone number is required').max(20),
  role: roleEnum,
});

const updateUserSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email address is required').max(160),
  phone: z.string().trim().min(6, 'Valid phone number is required').max(20),
  role: roleEnum,
  isActive: z.boolean().optional(),
});

const toggleStatusSchema = z.object({
  isActive: z.boolean(),
});

interface TargetUserRow extends RowDataPacket {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  isSuperAdmin: number;
  isActive: number;
  mustChangePassword: number;
}

@Injectable()
export class AdminService {
  constructor(
    private readonly db: DatabaseService,
    private readonly mailService: MailService
  ) {}

  private parseUserId(rawId: string): number {
    const userId = Number(rawId);
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new BadRequestException('Invalid user ID');
    }
    return userId;
  }

  private async isSuperAdminUser(userId: number): Promise<boolean> {
    const rows = await this.db.query<RowDataPacket[]>(
      'SELECT is_super_admin AS isSuperAdmin FROM users WHERE id = ? LIMIT 1',
      [userId]
    );
    return Boolean(rows[0]?.isSuperAdmin);
  }

  private async getTargetUser(userId: number, schoolId: number): Promise<TargetUserRow> {
    const rows = await this.db.query<TargetUserRow[]>(
      `SELECT u.id, u.full_name AS fullName, u.email, u.phone, u.role,
              u.is_super_admin AS isSuperAdmin, u.is_active AS isActive,
              u.must_change_password AS mustChangePassword
       FROM users u
       WHERE u.id = ? AND u.school_id = ?
       LIMIT 1`,
      [userId, schoolId]
    );

    const target = rows[0];
    if (!target) {
      throw new NotFoundException('User not found');
    }
    return target;
  }

  private generateTemporaryPassword(): string {
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lower = 'abcdefghijkmnopqrstuvwxyz';
    const digits = '23456789';
    const special = '@#$%';
    const all = upper + lower + digits + special;

    const chars = [
      upper[crypto.randomInt(upper.length)],
      lower[crypto.randomInt(lower.length)],
      digits[crypto.randomInt(digits.length)],
      special[crypto.randomInt(special.length)],
    ];

    for (let i = chars.length; i < 10; i += 1) {
      chars.push(all[crypto.randomInt(all.length)]);
    }

    for (let i = chars.length - 1; i > 0; i -= 1) {
      const j = crypto.randomInt(i + 1);
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }

    return chars.join('');
  }

  async listUsers(schoolId: number) {
    const rows = await this.db.query<RowDataPacket[]>(
      `SELECT u.id, u.full_name AS fullName, u.email, u.phone, u.role,
              u.must_change_password AS mustChangePassword,
              u.is_super_admin AS isSuperAdmin,
              u.is_active AS isActive,
              u.created_at AS createdAt
       FROM users u
       WHERE u.school_id = ?
       ORDER BY u.is_super_admin DESC, u.id DESC`,
      [schoolId]
    );

    const users = rows.map((row) => {
      const role = (row.role || 'parent') as UserRole;
      const isSuperAdmin = Boolean(row.isSuperAdmin);
      return {
        id: row.id,
        fullName: row.fullName,
        email: row.email,
        phone: row.phone,
        role,
        isSuperAdmin,
        mustChangePassword: !isSuperAdmin && Boolean(row.mustChangePassword),
        isActive: Boolean(row.isActive),
        createdAt: row.createdAt,
      };
    });

    const summary = {
      total: users.length,
      active: users.filter((u) => u.isActive).length,
      disabled: users.filter((u) => !u.isActive).length,
      pendingVerification: users.filter((u) => u.mustChangePassword).length,
    };

    return { users, summary };
  }

  async createUser(currentUser: AuthTokenPayload, body: unknown) {
    const { fullName, email, phone, role } = parseZod(
      createUserSchema,
      body,
      'Invalid user details'
    );
    const normalizedEmail = email.toLowerCase();
    const schoolId = currentUser.schoolId;
    const adminId = currentUser.userId;

    if (role === 'admin' && !(await this.isSuperAdminUser(adminId))) {
      throw new ForbiddenException('Only the Super Admin can create Admin accounts.');
    }

    const conn = await this.db.getConnection();
    let newUserId = 0;
    let temporaryPassword = '';

    try {
      const [existing] = await conn.query<RowDataPacket[]>(
        'SELECT id, email, phone FROM users WHERE LOWER(email) = LOWER(?) OR phone = ? LIMIT 1',
        [normalizedEmail, phone]
      );

      if (existing.length > 0) {
        const match = existing[0];
        if (String(match.email).toLowerCase() === normalizedEmail) {
          throw new ConflictException('A user with this email address already exists.');
        }
        throw new ConflictException('A user with this phone number already exists.');
      }

      temporaryPassword = this.generateTemporaryPassword();
      const passwordHash = await bcrypt.hash(temporaryPassword, 10);

      const [userRes] = await conn.query<ResultSetHeader>(
        `INSERT INTO users (school_id, full_name, email, phone, role, password_hash, must_change_password, is_super_admin, created_by)
         VALUES (?, ?, ?, ?, ?, ?, 1, 0, ?)`,
        [schoolId, fullName, normalizedEmail, phone, role, passwordHash, adminId]
      );
      newUserId = userRes.insertId;
    } finally {
      conn.release();
    }

    console.log(
      `\n[USER CREATED] Role: ${role} | Name: ${fullName} | Email: ${normalizedEmail} | Phone: ${phone} | Temp Password: ${temporaryPassword}\n`
    );

    const mailResult = await this.mailService.sendFirstLoginCredentialsEmail({
      to: normalizedEmail,
      fullName,
      role,
      temporaryPassword,
    });

    return {
      message: mailResult.sent
        ? `${role} account created and credentials sent to ${normalizedEmail}.`
        : `${role} account created. Credentials logged to console until notifications are configured.`,
      emailSent: mailResult.sent,
      ...(mailResult.reason ? { emailWarning: mailResult.reason } : {}),
      ...(process.env.NODE_ENV !== 'production' ? { temporaryPassword } : {}),
      user: {
        id: newUserId,
        fullName,
        email: normalizedEmail,
        phone,
        role,
        isSuperAdmin: false,
        mustChangePassword: true,
        isActive: true,
      },
    };
  }

  async updateUser(currentUser: AuthTokenPayload, rawId: string, body: unknown) {
    const userId = this.parseUserId(rawId);
    const data = parseZod(updateUserSchema, body, 'Invalid user update payload');
    const normalizedEmail = data.email.toLowerCase();

    const target = await this.getTargetUser(userId, currentUser.schoolId);
    if (target.isSuperAdmin) {
      throw new ForbiddenException('The Super Admin account cannot be modified.');
    }

    const touchesAdminRole = target.role === 'admin' || data.role === 'admin';
    if (touchesAdminRole && !(await this.isSuperAdminUser(currentUser.userId))) {
      throw new ForbiddenException('Only the Super Admin can manage Admin accounts.');
    }

    if (userId === currentUser.userId) {
      if (data.isActive === false) {
        throw new BadRequestException('You cannot deactivate your own account.');
      }
      if (data.role !== 'admin') {
        throw new BadRequestException('You cannot remove your own admin role.');
      }
    }

    const duplicates = await this.db.query<RowDataPacket[]>(
      'SELECT id, email, phone FROM users WHERE (LOWER(email) = LOWER(?) OR phone = ?) AND id != ? LIMIT 1',
      [normalizedEmail, data.phone, userId]
    );

    if (duplicates.length > 0) {
      const dup = duplicates[0];
      if (String(dup.email).toLowerCase() === normalizedEmail) {
        throw new ConflictException('Another user already uses this email address.');
      }
      throw new ConflictException('Another user already uses this phone number.');
    }

    const nextIsActive = data.isActive !== undefined ? data.isActive : Boolean(target.isActive);

    await this.db.execute(
      `UPDATE users
       SET full_name = ?, email = ?, phone = ?, role = ?, is_active = ?
       WHERE id = ? AND school_id = ?`,
      [
        data.fullName,
        normalizedEmail,
        data.phone,
        data.role,
        nextIsActive ? 1 : 0,
        userId,
        currentUser.schoolId,
      ]
    );

    return {
      message: 'User updated successfully.',
      user: {
        id: userId,
        fullName: data.fullName,
        email: normalizedEmail,
        phone: data.phone,
        role: data.role,
        isSuperAdmin: false,
        mustChangePassword: Boolean(target.mustChangePassword),
        isActive: nextIsActive,
      },
    };
  }

  async updateStatus(currentUser: AuthTokenPayload, rawId: string, body: unknown) {
    const userId = this.parseUserId(rawId);

    if (userId === currentUser.userId) {
      throw new BadRequestException('You cannot deactivate your own admin account');
    }

    const target = await this.getTargetUser(userId, currentUser.schoolId);
    if (target.isSuperAdmin) {
      throw new ForbiddenException('The Super Admin account cannot be disabled.');
    }

    if (target.role === 'admin' && !(await this.isSuperAdminUser(currentUser.userId))) {
      throw new ForbiddenException('Only the Super Admin can change Admin account status.');
    }

    const data = parseZod(toggleStatusSchema, body, 'isActive boolean is required');
    await this.db.execute('UPDATE users SET is_active = ? WHERE id = ? AND school_id = ?', [
      data.isActive ? 1 : 0,
      userId,
      currentUser.schoolId,
    ]);

    return {
      message: data.isActive ? 'User account enabled.' : 'User account disabled.',
      isActive: data.isActive,
    };
  }

  async resendTempPassword(currentUser: AuthTokenPayload, rawId: string) {
    const userId = this.parseUserId(rawId);
    const target = await this.getTargetUser(userId, currentUser.schoolId);

    if (target.isSuperAdmin) {
      throw new ForbiddenException('Super Admin password cannot be changed or reset.');
    }

    if (target.role === 'admin' && !(await this.isSuperAdminUser(currentUser.userId))) {
      throw new ForbiddenException('Only the Super Admin can reset Admin temporary passwords.');
    }

    const temporaryPassword = this.generateTemporaryPassword();
    const passwordHash = await bcrypt.hash(temporaryPassword, 10);

    await this.db.execute(
      'UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ? AND school_id = ?',
      [passwordHash, userId, currentUser.schoolId]
    );
    await this.db.execute(
      'UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL',
      [userId]
    );

    console.log(
      `\n[TEMP PASSWORD RESET] User: ${target.email} (${target.phone}) | Temp Password: ${temporaryPassword}\n`
    );

    const mailResult = await this.mailService.sendFirstLoginCredentialsEmail({
      to: target.email,
      fullName: target.fullName,
      role: target.role,
      temporaryPassword,
    });

    return {
      message: mailResult.sent
        ? `New temporary password sent to ${target.email}.`
        : `New temporary password generated for ${target.email} (logged to console).`,
      emailSent: mailResult.sent,
      ...(mailResult.reason ? { emailWarning: mailResult.reason } : {}),
      ...(process.env.NODE_ENV !== 'production' ? { temporaryPassword } : {}),
    };
  }

  async deleteUser(currentUser: AuthTokenPayload, rawId: string) {
    const userId = this.parseUserId(rawId);

    if (userId === currentUser.userId) {
      throw new BadRequestException('You cannot delete your own account.');
    }

    const target = await this.getTargetUser(userId, currentUser.schoolId);
    if (target.isSuperAdmin) {
      throw new ForbiddenException('The Super Admin account cannot be deleted.');
    }

    if (target.role === 'admin' && !(await this.isSuperAdminUser(currentUser.userId))) {
      throw new ForbiddenException('Only the Super Admin can delete Admin accounts.');
    }

    await this.db.execute('DELETE FROM users WHERE id = ? AND school_id = ?', [
      userId,
      currentUser.schoolId,
    ]);

    return { message: `User ${target.fullName} (${target.email}) deleted.` };
  }
}
