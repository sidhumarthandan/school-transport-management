import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { AuthTokenPayload } from '../common/types/auth.types';
import { generateTemporaryPassword } from '../common/utils/password';
import { parseZod } from '../common/utils/zod';
import { DatabaseService } from '../database/database.service';
import { MailService } from '../mail/mail.service';

const driverPayloadSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email address is required').max(160),
  phone: z.string().trim().min(6, 'Valid phone number is required').max(30),
  licenseNumber: z.string().trim().max(60).optional().default(''),
  licenseExpiry: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'License expiry must be YYYY-MM-DD')
    .optional()
    .or(z.literal('')),
  badgeNumber: z.string().trim().max(40).optional().default(''),
  emergencyContact: z.string().trim().max(30).optional().default(''),
  notes: z.string().trim().max(255).optional().default(''),
  vehicleId: z.number().int().positive().nullable().optional(),
  isActive: z.boolean().optional(),
});

const assignBusSchema = z.object({
  vehicleId: z.number().int().positive().nullable(),
});

@Injectable()
export class AdminDriversService {
  constructor(
    private readonly db: DatabaseService,
    private readonly mailService: MailService
  ) {}

  private parseDriverId(rawId: string): number {
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      throw new BadRequestException('Invalid driver ID');
    }
    return id;
  }

  private async applyBusAssignment(
    conn: PoolConnection,
    schoolId: number,
    driverId: number,
    vehicleId: number | null
  ): Promise<void> {
    await conn.query(
      'UPDATE trips SET driver_id = NULL WHERE school_id = ? AND driver_id = ?',
      [schoolId, driverId]
    );

    if (!vehicleId) return;

    const [busRows] = await conn.query<RowDataPacket[]>(
      `SELECT v.id AS vehicleId, r.id AS routeId,
              (SELECT name FROM route_stops WHERE route_id = r.id ORDER BY stop_order ASC, id ASC LIMIT 1) AS firstStopName
       FROM vehicles v
       LEFT JOIN routes r ON r.vehicle_id = v.id
       WHERE v.id = ? AND v.school_id = ?
       LIMIT 1`,
      [vehicleId, schoolId]
    );

    const bus = busRows[0];
    if (!bus) {
      throw new BadRequestException('Selected bus was not found.');
    }
    if (!bus.routeId) {
      throw new BadRequestException('Selected bus does not have a route configured yet.');
    }

    const [existingTrips] = await conn.query<RowDataPacket[]>(
      'SELECT id FROM trips WHERE vehicle_id = ? AND school_id = ? ORDER BY id DESC LIMIT 1',
      [vehicleId, schoolId]
    );

    if (existingTrips.length > 0) {
      await conn.query('UPDATE trips SET driver_id = ?, route_id = ? WHERE id = ?', [
        driverId,
        bus.routeId,
        existingTrips[0].id,
      ]);
    } else {
      await conn.query(
        `INSERT INTO trips
           (school_id, route_id, vehicle_id, driver_id, attendant_id, trip_type, status, scheduled_start, next_stop_name, delay_minutes, checklist_done)
         VALUES (?, ?, ?, ?, NULL, 'morning_pickup', 'in_progress', '07:15 AM', ?, 0, 1)`,
        [schoolId, bus.routeId, vehicleId, driverId, bus.firstStopName || 'First Stop']
      );
    }
  }

  async listDrivers(schoolId: number) {
    const [driverRows, busRows] = await Promise.all([
      this.db.query<RowDataPacket[]>(
        `SELECT u.id, u.full_name AS fullName, u.email, u.phone,
                u.must_change_password AS mustChangePassword,
                u.is_active AS isActive, u.created_at AS createdAt,
                dp.license_number AS licenseNumber,
                DATE_FORMAT(dp.license_expiry, '%Y-%m-%d') AS licenseExpiry,
                dp.badge_number AS badgeNumber,
                dp.emergency_contact AS emergencyContact,
                dp.notes,
                t.id AS tripId, t.status AS tripStatus, t.scheduled_start AS scheduledStart,
                v.id AS vehicleId, v.bus_code AS busCode, v.registration_number AS registrationNumber,
                r.code AS routeCode, r.name AS routeName,
                att.full_name AS attendantName, att.phone AS attendantPhone,
                (SELECT COUNT(*) FROM students s WHERE s.route_id = r.id) AS studentCount
         FROM users u
         LEFT JOIN driver_profiles dp ON dp.user_id = u.id
         LEFT JOIN trips t ON t.id = (
           SELECT t2.id FROM trips t2 WHERE t2.driver_id = u.id ORDER BY t2.id DESC LIMIT 1
         )
         LEFT JOIN vehicles v ON v.id = t.vehicle_id
         LEFT JOIN routes r ON r.id = t.route_id
         LEFT JOIN users att ON att.id = t.attendant_id
         WHERE u.school_id = ? AND u.role = 'driver'
         ORDER BY u.id DESC`,
        [schoolId]
      ),
      this.db.query<RowDataPacket[]>(
        `SELECT v.id, v.bus_code AS busCode, v.registration_number AS registrationNumber,
                r.code AS routeCode, r.name AS routeName,
                t.driver_id AS currentDriverId,
                drv.full_name AS currentDriverName
         FROM vehicles v
         LEFT JOIN routes r ON r.vehicle_id = v.id
         LEFT JOIN trips t ON t.id = (
           SELECT t2.id FROM trips t2 WHERE t2.vehicle_id = v.id ORDER BY t2.id DESC LIMIT 1
         )
         LEFT JOIN users drv ON drv.id = t.driver_id
         WHERE v.school_id = ?
         ORDER BY v.bus_code ASC`,
        [schoolId]
      ),
    ]);

    const drivers = driverRows.map((row) => ({
      id: row.id,
      fullName: row.fullName,
      email: row.email,
      phone: row.phone,
      mustChangePassword: Boolean(row.mustChangePassword),
      isActive: Boolean(row.isActive),
      createdAt: row.createdAt,
      licenseNumber: row.licenseNumber || '',
      licenseExpiry: row.licenseExpiry || '',
      badgeNumber: row.badgeNumber || '',
      emergencyContact: row.emergencyContact || '',
      notes: row.notes || '',
      vehicleId: row.vehicleId ?? null,
      busCode: row.busCode ?? null,
      registrationNumber: row.registrationNumber ?? null,
      routeCode: row.routeCode ?? null,
      routeName: row.routeName ?? null,
      tripId: row.tripId ?? null,
      tripStatus: row.tripStatus ?? null,
      scheduledStart: row.scheduledStart ?? null,
      attendantName: row.attendantName ?? null,
      attendantPhone: row.attendantPhone ?? null,
      studentCount: Number(row.studentCount || 0),
    }));

    const summary = {
      total: drivers.length,
      active: drivers.filter((d) => d.isActive).length,
      assigned: drivers.filter((d) => Boolean(d.vehicleId)).length,
      unassigned: drivers.filter((d) => !d.vehicleId).length,
      disabled: drivers.filter((d) => !d.isActive).length,
    };

    return { drivers, buses: busRows, summary };
  }

  async createDriver(currentUser: AuthTokenPayload, body: unknown) {
    const data = parseZod(driverPayloadSchema, body, 'Invalid driver details');
    const normalizedEmail = data.email.toLowerCase();
    const temporaryPassword = generateTemporaryPassword();
    const passwordHash = await bcrypt.hash(temporaryPassword, 10);

    const conn = await this.db.getConnection();
    let driverId = 0;

    try {
      const [existing] = await conn.query<RowDataPacket[]>(
        'SELECT id, email, phone FROM users WHERE LOWER(email) = LOWER(?) OR phone = ? LIMIT 1',
        [normalizedEmail, data.phone]
      );
      if (existing.length > 0) {
        if (String(existing[0].email).toLowerCase() === normalizedEmail) {
          throw new ConflictException('A user with this email address already exists.');
        }
        throw new ConflictException('A user with this phone number already exists.');
      }

      await conn.beginTransaction();

      const [res] = await conn.query<ResultSetHeader>(
        `INSERT INTO users
           (school_id, full_name, email, phone, role, password_hash, must_change_password, is_super_admin, created_by)
         VALUES (?, ?, ?, ?, 'driver', ?, 1, 0, ?)`,
        [currentUser.schoolId, data.fullName, normalizedEmail, data.phone, passwordHash, currentUser.userId]
      );
      driverId = res.insertId;

      await conn.query(
        `INSERT INTO driver_profiles
           (user_id, school_id, license_number, license_expiry, badge_number, emergency_contact, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          driverId,
          currentUser.schoolId,
          data.licenseNumber || null,
          data.licenseExpiry || null,
          data.badgeNumber || null,
          data.emergencyContact || null,
          data.notes || null,
        ]
      );

      if (data.vehicleId) {
        await this.applyBusAssignment(conn, currentUser.schoolId, driverId, data.vehicleId);
      }

      await conn.commit();
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }

    console.log(
      `\n[DRIVER CREATED] Name: ${data.fullName} | Email: ${normalizedEmail} | Phone: ${data.phone} | Temp Password: ${temporaryPassword}\n`
    );

    const mailResult = await this.mailService.sendFirstLoginCredentialsEmail({
      to: normalizedEmail,
      fullName: data.fullName,
      role: 'driver',
      temporaryPassword,
    });

    return {
      message: mailResult.sent
        ? `Driver account created and credentials sent to ${normalizedEmail}.`
        : `Driver ${data.fullName} created. Credentials logged to console until notifications are configured.`,
      emailSent: mailResult.sent,
      ...(process.env.NODE_ENV !== 'production' ? { temporaryPassword } : {}),
      driverId,
      email: normalizedEmail,
    };
  }

  async updateDriver(schoolId: number, rawId: string, body: unknown) {
    const driverId = this.parseDriverId(rawId);
    const data = parseZod(driverPayloadSchema, body, 'Invalid driver details');
    const normalizedEmail = data.email.toLowerCase();

    const conn = await this.db.getConnection();
    try {
      const [targets] = await conn.query<RowDataPacket[]>(
        "SELECT id, is_active AS isActive FROM users WHERE id = ? AND school_id = ? AND role = 'driver' LIMIT 1",
        [driverId, schoolId]
      );
      if (targets.length === 0) {
        throw new NotFoundException('Driver not found');
      }

      const [duplicates] = await conn.query<RowDataPacket[]>(
        'SELECT id, email, phone FROM users WHERE (LOWER(email) = LOWER(?) OR phone = ?) AND id != ? LIMIT 1',
        [normalizedEmail, data.phone, driverId]
      );
      if (duplicates.length > 0) {
        if (String(duplicates[0].email).toLowerCase() === normalizedEmail) {
          throw new ConflictException('Another user already uses this email address.');
        }
        throw new ConflictException('Another user already uses this phone number.');
      }

      const nextIsActive = data.isActive !== undefined ? data.isActive : Boolean(targets[0].isActive);

      await conn.beginTransaction();

      await conn.query(
        'UPDATE users SET full_name = ?, email = ?, phone = ?, is_active = ? WHERE id = ? AND school_id = ?',
        [data.fullName, normalizedEmail, data.phone, nextIsActive ? 1 : 0, driverId, schoolId]
      );

      await conn.query(
        `INSERT INTO driver_profiles
           (user_id, school_id, license_number, license_expiry, badge_number, emergency_contact, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           license_number = VALUES(license_number),
           license_expiry = VALUES(license_expiry),
           badge_number = VALUES(badge_number),
           emergency_contact = VALUES(emergency_contact),
           notes = VALUES(notes)`,
        [
          driverId,
          schoolId,
          data.licenseNumber || null,
          data.licenseExpiry || null,
          data.badgeNumber || null,
          data.emergencyContact || null,
          data.notes || null,
        ]
      );

      if (data.vehicleId !== undefined) {
        await this.applyBusAssignment(conn, schoolId, driverId, data.vehicleId);
      }

      await conn.commit();
      return { message: `Driver ${data.fullName} updated.` };
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  }

  async assignBus(schoolId: number, rawId: string, body: unknown) {
    const driverId = this.parseDriverId(rawId);
    const { vehicleId } = parseZod(assignBusSchema, body, 'Invalid bus assignment');

    const conn = await this.db.getConnection();
    try {
      const [targets] = await conn.query<RowDataPacket[]>(
        "SELECT id, full_name AS fullName FROM users WHERE id = ? AND school_id = ? AND role = 'driver' LIMIT 1",
        [driverId, schoolId]
      );
      if (targets.length === 0) {
        throw new NotFoundException('Driver not found');
      }

      await conn.beginTransaction();
      await this.applyBusAssignment(conn, schoolId, driverId, vehicleId);
      await conn.commit();

      return {
        message: vehicleId
          ? `Assigned bus to ${targets[0].fullName}.`
          : `Unassigned bus from ${targets[0].fullName}.`,
      };
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  }

  async deleteDriver(schoolId: number, rawId: string) {
    const driverId = this.parseDriverId(rawId);
    const res = await this.db.execute(
      "DELETE FROM users WHERE id = ? AND school_id = ? AND role = 'driver'",
      [driverId, schoolId]
    );
    if (res.affectedRows === 0) {
      throw new NotFoundException('Driver not found');
    }
    return { message: 'Driver removed.' };
  }
}
