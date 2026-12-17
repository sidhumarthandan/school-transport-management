import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { z } from 'zod';
import { RowDataPacket } from 'mysql2';
import { pool } from '../db/pool';
import { AuthenticatedRequest, requireAuth, signAuthToken } from '../middleware/auth';
import { UserRole } from '../types';

export const authRouter = Router();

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
  is_active: number;
  school_name: string;
  campus_name: string;
}

interface RoleRow extends RowDataPacket {
  role: UserRole;
  is_primary: number;
}

async function findUserByIdentifier(identifier: string): Promise<UserRow | null> {
  const [rows] = await pool.query<UserRow[]>(
    `SELECT u.id, u.school_id, u.full_name, u.email, u.phone, u.password_hash, u.is_active,
            s.name AS school_name, s.campus_name
     FROM users u
     JOIN schools s ON s.id = u.school_id
     WHERE (LOWER(u.email) = LOWER(?) OR u.phone = ?)
     LIMIT 1`,
    [identifier, identifier]
  );

  return rows[0] ?? null;
}

async function getUserRoles(userId: number): Promise<UserRole[]> {
  const [rows] = await pool.query<RoleRow[]>(
    'SELECT role, is_primary FROM user_roles WHERE user_id = ? ORDER BY is_primary DESC, id ASC',
    [userId]
  );
  return rows.map((r) => r.role);
}

authRouter.post('/login', async (req, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid credentials format' });
    return;
  }

  try {
    const user = await findUserByIdentifier(parsed.data.identifier);
    if (!user || !user.is_active) {
      res.status(401).json({ message: 'Invalid email/phone or password' });
      return;
    }

    const passwordMatches = await bcrypt.compare(parsed.data.password, user.password_hash);
    if (!passwordMatches) {
      res.status(401).json({ message: 'Invalid email/phone or password' });
      return;
    }

    const roles = await getUserRoles(user.id);
    if (roles.length === 0) {
      res.status(403).json({ message: 'No authorized role assigned to this account' });
      return;
    }

    const activeRole = roles[0];
    const token = signAuthToken({
      userId: user.id,
      schoolId: user.school_id,
      email: user.email,
      roles,
      activeRole,
    });

    res.json({
      token,
      user: {
        id: user.id,
        fullName: user.full_name,
        email: user.email,
        phone: user.phone,
        schoolId: user.school_id,
        schoolName: user.school_name,
        campusName: user.campus_name,
        roles,
        activeRole,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Unable to sign in right now' });
  }
});

authRouter.post('/forgot-password', async (req, res: Response) => {
  const parsed = forgotSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message || 'Email or phone is required' });
    return;
  }

  try {
    const user = await findUserByIdentifier(parsed.data.identifier);
    let devResetCode: string | undefined;

    if (user && user.is_active) {
      const code = String(crypto.randomInt(100000, 999999));
      await pool.query(
        'UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL',
        [user.id]
      );
      await pool.query(
        'INSERT INTO password_resets (user_id, reset_code, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 15 MINUTE))',
        [user.id, code]
      );

      if (process.env.NODE_ENV !== 'production') {
        devResetCode = code;
      }
    }

    res.json({
      message: 'If an account matches that email or phone, a 6-digit reset code has been generated.',
      ...(devResetCode ? { devResetCode } : {}),
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ message: 'Unable to process password reset request' });
  }
});

authRouter.post('/reset-password', async (req, res: Response) => {
  const parsed = resetSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid reset request' });
    return;
  }

  try {
    const user = await findUserByIdentifier(parsed.data.identifier);
    if (!user) {
      res.status(400).json({ message: 'Invalid reset code or account' });
      return;
    }

    const [resetRows] = await pool.query<RowDataPacket[]>(
      `SELECT id FROM password_resets
       WHERE user_id = ? AND reset_code = ? AND used_at IS NULL AND expires_at > NOW()
       ORDER BY id DESC LIMIT 1`,
      [user.id, parsed.data.resetCode]
    );

    if (resetRows.length === 0) {
      res.status(400).json({ message: 'Reset code is invalid or expired' });
      return;
    }

    const newHash = await bcrypt.hash(parsed.data.newPassword, 10);
    await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, user.id]);
    await pool.query('UPDATE password_resets SET used_at = NOW() WHERE id = ?', [resetRows[0].id]);

    res.json({ message: 'Password has been reset successfully. You can now log in.' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ message: 'Unable to reset password' });
  }
});

authRouter.get('/me', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const [rows] = await pool.query<UserRow[]>(
      `SELECT u.id, u.school_id, u.full_name, u.email, u.phone, u.is_active,
              s.name AS school_name, s.campus_name
       FROM users u
       JOIN schools s ON s.id = u.school_id
       WHERE u.id = ? LIMIT 1`,
      [userId]
    );

    const user = rows[0];
    if (!user || !user.is_active) {
      res.status(401).json({ message: 'User account unavailable' });
      return;
    }

    const roles = await getUserRoles(user.id);
    const activeRole = roles.includes(req.user!.activeRole) ? req.user!.activeRole : roles[0];

    res.json({
      user: {
        id: user.id,
        fullName: user.full_name,
        email: user.email,
        phone: user.phone,
        schoolId: user.school_id,
        schoolName: user.school_name,
        campusName: user.campus_name,
        roles,
        activeRole,
      },
    });
  } catch (error) {
    console.error('Fetch me error:', error);
    res.status(500).json({ message: 'Unable to verify session' });
  }
});

authRouter.post('/switch-role', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = switchRoleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Invalid role selected' });
    return;
  }

  const roles = await getUserRoles(req.user!.userId);
  if (!roles.includes(parsed.data.role)) {
    res.status(403).json({ message: 'You are not authorized for this role' });
    return;
  }

  const token = signAuthToken({
    ...req.user!,
    roles,
    activeRole: parsed.data.role,
  });

  res.json({ token, activeRole: parsed.data.role });
});
