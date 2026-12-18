import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { z } from 'zod';
import { AuthTokenPayload } from '../common/types/auth.types';
import { parseZod } from '../common/utils/zod';
import { DatabaseService } from '../database/database.service';
import { MailService } from '../mail/mail.service';

const createUserSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required'),
  email: z.string().trim().email('Valid email address is required'),
  phone: z.string().trim().min(6, 'Valid phone number is required').max(20),
  role: z.enum(['driver', 'attendant', 'parent'], {
    error: 'Role must be driver, attendant, or parent',
  }),
});

const toggleStatusSchema = z.object({
  isActive: z.boolean(),
});

@Injectable()
export class AdminService {
  constructor(
    private readonly db: DatabaseService,
    private readonly mailService: MailService
  ) {}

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
      `SELECT u.id, u.full_name AS fullName, u.email, u.phone,
              u.must_change_password AS mustChangePassword, u.is_active AS isActive,
              u.created_at AS createdAt,
              GROUP_CONCAT(ur.role ORDER BY ur.is_primary DESC SEPARATOR ',') AS rolesCsv
       FROM users u
       JOIN user_roles ur ON ur.user_id = u.id
       WHERE u.school_id = ?
       GROUP BY u.id
       ORDER BY u.id DESC`,
      [schoolId]
    );

    const users = rows.map((row) => ({
      id: row.id,
      fullName: row.fullName,
      email: row.email,
      phone: row.phone,
      mustChangePassword: Boolean(row.mustChangePassword),
      isActive: Boolean(row.isActive),
      createdAt: row.createdAt,
      roles: String(row.rolesCsv || '')
        .split(',')
        .filter(Boolean),
    }));

    return { users };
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

    const conn = await this.db.getConnection();
    let newUserId = 0;
    let temporaryPassword = '';

    try {
      const [existing] = await conn.query<RowDataPacket[]>(
        'SELECT id FROM users WHERE LOWER(email) = LOWER(?) OR phone = ? LIMIT 1',
        [normalizedEmail, phone]
      );

      if (existing.length > 0) {
        throw new ConflictException('A user with this email or phone already exists.');
      }

      temporaryPassword = this.generateTemporaryPassword();
      const passwordHash = await bcrypt.hash(temporaryPassword, 10);

      await conn.beginTransaction();

      const [userRes] = await conn.query<ResultSetHeader>(
        `INSERT INTO users (school_id, full_name, email, phone, password_hash, must_change_password, created_by)
         VALUES (?, ?, ?, ?, ?, 1, ?)`,
        [schoolId, fullName, normalizedEmail, phone, passwordHash, adminId]
      );
      newUserId = userRes.insertId;

      await conn.query('INSERT INTO user_roles (user_id, role, is_primary) VALUES (?, ?, 1)', [
        newUserId,
        role,
      ]);

      await conn.commit();
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }

    const mailResult = await this.mailService.sendFirstLoginCredentialsEmail({
      to: normalizedEmail,
      fullName,
      role,
      temporaryPassword,
    });

    return {
      message: mailResult.sent
        ? `${role} account created and credentials sent to ${normalizedEmail}.`
        : `${role} account created. ${mailResult.reason || ''}`.trim(),
      emailSent: mailResult.sent,
      ...(mailResult.reason ? { emailWarning: mailResult.reason } : {}),
      ...(process.env.NODE_ENV !== 'production' ? { temporaryPassword } : {}),
      user: {
        id: newUserId,
        fullName,
        email: normalizedEmail,
        phone,
        roles: [role],
        mustChangePassword: true,
        isActive: true,
      },
    };
  }

  async updateStatus(currentUser: AuthTokenPayload, rawId: string, body: unknown) {
    const userId = Number(rawId);
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new BadRequestException('Invalid user ID');
    }

    if (userId === currentUser.userId) {
      throw new BadRequestException('You cannot deactivate your own admin account');
    }

    const data = parseZod(toggleStatusSchema, body, 'isActive boolean is required');
    await this.db.execute('UPDATE users SET is_active = ? WHERE id = ? AND school_id = ?', [
      data.isActive ? 1 : 0,
      userId,
      currentUser.schoolId,
    ]);

    return { message: 'User status updated', isActive: data.isActive };
  }

  async resendTempPassword(currentUser: AuthTokenPayload, rawId: string) {
    const userId = Number(rawId);
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new BadRequestException('Invalid user ID');
    }

    const rows = await this.db.query<RowDataPacket[]>(
      `SELECT u.id, u.full_name AS fullName, u.email,
              (SELECT ur.role FROM user_roles ur WHERE ur.user_id = u.id ORDER BY ur.is_primary DESC LIMIT 1) AS role
       FROM users u
       WHERE u.id = ? AND u.school_id = ? LIMIT 1`,
      [userId, currentUser.schoolId]
    );

    const target = rows[0];
    if (!target) {
      throw new NotFoundException('User not found');
    }

    const temporaryPassword = this.generateTemporaryPassword();
    const passwordHash = await bcrypt.hash(temporaryPassword, 10);

    await this.db.execute('UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?', [
      passwordHash,
      userId,
    ]);

    const mailResult = await this.mailService.sendFirstLoginCredentialsEmail({
      to: target.email,
      fullName: target.fullName,
      role: target.role || 'user',
      temporaryPassword,
    });

    return {
      message: mailResult.sent
        ? `New temporary password sent to ${target.email}.`
        : `New temporary password generated. ${mailResult.reason || ''}`.trim(),
      emailSent: mailResult.sent,
      ...(mailResult.reason ? { emailWarning: mailResult.reason } : {}),
      ...(process.env.NODE_ENV !== 'production' ? { temporaryPassword } : {}),
    };
  }
}
