import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { z } from 'zod';
import { parseZod } from '../common/utils/zod';
import { DatabaseService } from '../database/database.service';

const stopInputSchema = z.object({
  id: z.number().int().positive().optional(),
  name: z.string().trim().min(2, 'Stop name is required').max(160),
  scheduledTime: z.string().trim().min(2, 'Scheduled time is required').max(20),
});

const busRouteSchema = z.object({
  busCode: z.string().trim().min(2, 'Bus number is required').max(32),
  registrationNumber: z.string().trim().min(3, 'Registration number is required').max(40),
  capacity: z.coerce.number().int().min(5).max(120).default(40),
  status: z.enum(['on_road', 'idle', 'maintenance']).optional().default('on_road'),
  routeCode: z.string().trim().min(1, 'Route code is required').max(32),
  routeName: z.string().trim().min(2, 'Route name is required').max(160),
  driverId: z.number().int().positive().nullable().optional(),
  attendantId: z.number().int().positive().nullable().optional(),
  scheduledStart: z.string().trim().min(2).max(20).optional().default('07:15 AM'),
  tripType: z.enum(['morning_pickup', 'afternoon_drop']).optional().default('morning_pickup'),
  stops: z.array(stopInputSchema).min(1, 'Add at least one route stop'),
});

const studentSchema = z.object({
  vehicleId: z.coerce.number().int().positive('Bus selection is required'),
  pickupStopId: z.coerce.number().int().positive('Pickup stop selection is required'),
  fullName: z.string().trim().min(2, 'Student full name is required').max(120),
  gradeSection: z.string().trim().min(1, 'Class / grade is required').max(40),
  parentId: z.number().int().positive().nullable().optional(),
  parentName: z.string().trim().min(2, 'Parent name is required').max(120),
  parentPhone: z.string().trim().min(6, 'Parent phone is required').max(30),
  parentEmail: z
    .string()
    .trim()
    .email('Valid parent email is required')
    .max(160)
    .optional()
    .or(z.literal('')),
  boardingStatus: z.enum(['pending', 'boarded', 'dropped', 'absent']).optional(),
});

@Injectable()
export class AdminTransportService {
  constructor(private readonly db: DatabaseService) {}

  private parseId(rawId: string, label = 'ID'): number {
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      throw new BadRequestException(`Invalid ${label}`);
    }
    return id;
  }

  private async validateStaffMember(
    schoolId: number,
    userId: number | null | undefined,
    expectedRole: 'driver' | 'attendant' | 'parent'
  ): Promise<RowDataPacket | null> {
    if (!userId) return null;
    const rows = await this.db.query<RowDataPacket[]>(
      `SELECT id, full_name AS fullName, email, phone
       FROM users
       WHERE id = ? AND school_id = ? AND role = ? AND is_active = 1
       LIMIT 1`,
      [userId, schoolId, expectedRole]
    );
    if (rows.length === 0) {
      throw new BadRequestException(`Selected ${expectedRole} is invalid or inactive.`);
    }
    return rows[0];
  }

  async getStaffOptions(schoolId: number) {
    const rows = await this.db.query<RowDataPacket[]>(
      `SELECT id, full_name AS fullName, email, phone, role
       FROM users
       WHERE school_id = ? AND is_active = 1 AND role IN ('driver', 'attendant', 'parent')
       ORDER BY full_name ASC`,
      [schoolId]
    );

    return {
      drivers: rows.filter((r) => r.role === 'driver'),
      attendants: rows.filter((r) => r.role === 'attendant'),
      parents: rows.filter((r) => r.role === 'parent'),
    };
  }

  async listBusesAndRoutes(schoolId: number) {
    const busRows = await this.db.query<RowDataPacket[]>(
      `SELECT v.id, v.bus_code AS busCode, v.registration_number AS registrationNumber,
              v.capacity, v.status, v.gps_status AS gpsStatus,
              r.id AS routeId, r.code AS routeCode, r.name AS routeName,
              t.id AS tripId, t.driver_id AS driverId, t.attendant_id AS attendantId,
              t.trip_type AS tripType, t.status AS tripStatus, t.scheduled_start AS scheduledStart,
              t.next_stop_name AS nextStopName, t.delay_minutes AS delayMinutes,
              drv.full_name AS driverName, drv.phone AS driverPhone, drv.email AS driverEmail,
              dp.license_number AS driverLicense, dp.badge_number AS driverBadge,
              att.full_name AS attendantName, att.phone AS attendantPhone, att.email AS attendantEmail,
              (SELECT COUNT(*) FROM students s WHERE COALESCE(s.vehicle_id, r.vehicle_id) = v.id) AS studentCount,
              (SELECT SUM(CASE WHEN s.boarding_status = 'boarded' THEN 1 ELSE 0 END) FROM students s WHERE COALESCE(s.vehicle_id, r.vehicle_id) = v.id) AS boardedCount,
              (SELECT SUM(CASE WHEN s.boarding_status = 'dropped' THEN 1 ELSE 0 END) FROM students s WHERE COALESCE(s.vehicle_id, r.vehicle_id) = v.id) AS droppedCount,
              (SELECT SUM(CASE WHEN s.boarding_status = 'pending' THEN 1 ELSE 0 END) FROM students s WHERE COALESCE(s.vehicle_id, r.vehicle_id) = v.id) AS pendingCount,
              (SELECT SUM(CASE WHEN s.boarding_status = 'absent' THEN 1 ELSE 0 END) FROM students s WHERE COALESCE(s.vehicle_id, r.vehicle_id) = v.id) AS absentCount
       FROM vehicles v
       LEFT JOIN routes r ON r.vehicle_id = v.id
       LEFT JOIN trips t ON t.id = (
         SELECT t2.id FROM trips t2 WHERE t2.vehicle_id = v.id ORDER BY t2.id DESC LIMIT 1
       )
       LEFT JOIN users drv ON drv.id = t.driver_id
       LEFT JOIN driver_profiles dp ON dp.user_id = drv.id
       LEFT JOIN users att ON att.id = t.attendant_id
       WHERE v.school_id = ?
       ORDER BY v.bus_code ASC, v.id DESC`,
      [schoolId]
    );

    const routeIds = busRows.map((b) => b.routeId).filter((id): id is number => Boolean(id));
    const stopsByRoute = new Map<
      number,
      { id: number; stopOrder: number; name: string; scheduledTime: string }[]
    >();

    if (routeIds.length > 0) {
      const placeholders = routeIds.map(() => '?').join(', ');
      const stopRows = await this.db.query<RowDataPacket[]>(
        `SELECT id, route_id AS routeId, stop_order AS stopOrder, name, scheduled_time AS scheduledTime
         FROM route_stops
         WHERE route_id IN (${placeholders})
         ORDER BY stop_order ASC, id ASC`,
        routeIds
      );
      for (const s of stopRows) {
        const list = stopsByRoute.get(s.routeId) || [];
        list.push({
          id: s.id,
          stopOrder: s.stopOrder,
          name: s.name,
          scheduledTime: s.scheduledTime,
        });
        stopsByRoute.set(s.routeId, list);
      }
    }

    const buses = busRows.map((row) => ({
      id: row.id,
      busCode: row.busCode,
      registrationNumber: row.registrationNumber,
      capacity: row.capacity,
      status: row.status,
      gpsStatus: row.gpsStatus,
      routeId: row.routeId ?? null,
      routeCode: row.routeCode ?? '',
      routeName: row.routeName ?? '',
      tripId: row.tripId ?? null,
      driverId: row.driverId ?? null,
      driverName: row.driverName ?? null,
      driverPhone: row.driverPhone ?? null,
      driverEmail: row.driverEmail ?? null,
      driverLicense: row.driverLicense ?? null,
      driverBadge: row.driverBadge ?? null,
      attendantId: row.attendantId ?? null,
      attendantName: row.attendantName ?? null,
      attendantPhone: row.attendantPhone ?? null,
      attendantEmail: row.attendantEmail ?? null,
      tripType: row.tripType ?? 'morning_pickup',
      tripStatus: row.tripStatus ?? null,
      scheduledStart: row.scheduledStart ?? '07:15 AM',
      nextStopName: row.nextStopName ?? null,
      delayMinutes: Number(row.delayMinutes || 0),
      studentCount: Number(row.studentCount || 0),
      attendanceSummary: {
        total: Number(row.studentCount || 0),
        boarded: Number(row.boardedCount || 0),
        dropped: Number(row.droppedCount || 0),
        pending: Number(row.pendingCount || 0),
        absent: Number(row.absentCount || 0),
      },
      stops: row.routeId ? stopsByRoute.get(row.routeId) || [] : [],
    }));

    return { buses };
  }

  async getBusDetails(schoolId: number, rawId: string) {
    const vehicleId = this.parseId(rawId, 'bus ID');
    const { buses } = await this.listBusesAndRoutes(schoolId);
    const bus = buses.find((b) => b.id === vehicleId);
    if (!bus) {
      throw new NotFoundException('Bus not found');
    }

    const [{ students }, incidents] = await Promise.all([
      this.listStudents(schoolId, String(vehicleId)),
      this.db.query<RowDataPacket[]>(
        `SELECT i.id, i.severity, i.title, i.description, i.status, i.created_at AS createdAt,
                u.full_name AS reporterName
         FROM incidents i
         JOIN users u ON u.id = i.reported_by
         WHERE i.school_id = ? AND (i.bus_code = ? OR i.trip_id = ?)
         ORDER BY i.id DESC
         LIMIT 10`,
        [schoolId, bus.busCode, bus.tripId ?? -1]
      ),
    ]);

    return { bus, students, incidents };
  }

  async createBusAndRoute(schoolId: number, body: unknown) {
    const data = parseZod(busRouteSchema, body, 'Invalid bus and route details');
    const busCode = data.busCode.toUpperCase();
    const regNo = data.registrationNumber.toUpperCase();

    await this.validateStaffMember(schoolId, data.driverId, 'driver');
    await this.validateStaffMember(schoolId, data.attendantId, 'attendant');

    const conn = await this.db.getConnection();
    try {
      const [dups] = await conn.query<RowDataPacket[]>(
        `SELECT bus_code AS busCode, registration_number AS registrationNumber
         FROM vehicles
         WHERE (school_id = ? AND UPPER(bus_code) = ?) OR UPPER(registration_number) = ?
         LIMIT 1`,
        [schoolId, busCode, regNo]
      );
      if (dups.length > 0) {
        if (String(dups[0].busCode).toUpperCase() === busCode) {
          throw new ConflictException(`Bus number ${busCode} already exists.`);
        }
        throw new ConflictException(`Registration number ${regNo} already exists.`);
      }

      await conn.beginTransaction();

      const [vehRes] = await conn.query<ResultSetHeader>(
        `INSERT INTO vehicles (school_id, bus_code, registration_number, capacity, status, gps_status)
         VALUES (?, ?, ?, ?, ?, 'live')`,
        [schoolId, busCode, regNo, data.capacity, data.status]
      );
      const vehicleId = vehRes.insertId;

      const [routeRes] = await conn.query<ResultSetHeader>(
        'INSERT INTO routes (school_id, vehicle_id, code, name) VALUES (?, ?, ?, ?)',
        [schoolId, vehicleId, data.routeCode.toUpperCase(), data.routeName]
      );
      const routeId = routeRes.insertId;

      for (let i = 0; i < data.stops.length; i += 1) {
        await conn.query(
          'INSERT INTO route_stops (route_id, stop_order, name, scheduled_time) VALUES (?, ?, ?, ?)',
          [routeId, i + 1, data.stops[i].name, data.stops[i].scheduledTime]
        );
      }

      if (data.driverId || data.attendantId) {
        await conn.query(
          `INSERT INTO trips
             (school_id, route_id, vehicle_id, driver_id, attendant_id, trip_type, status, scheduled_start, next_stop_name, delay_minutes, checklist_done)
           VALUES (?, ?, ?, ?, ?, ?, 'in_progress', ?, ?, 0, 1)`,
          [
            schoolId,
            routeId,
            vehicleId,
            data.driverId ?? null,
            data.attendantId ?? null,
            data.tripType,
            data.scheduledStart,
            data.stops[0].name,
          ]
        );
      }

      await conn.commit();
      return {
        message: `Bus ${busCode} and route ${data.routeCode.toUpperCase()} created.`,
        vehicleId,
        routeId,
      };
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  }

  async updateBusAndRoute(schoolId: number, rawId: string, body: unknown) {
    const vehicleId = this.parseId(rawId, 'bus ID');
    const data = parseZod(busRouteSchema, body, 'Invalid bus and route details');
    const busCode = data.busCode.toUpperCase();
    const regNo = data.registrationNumber.toUpperCase();

    await this.validateStaffMember(schoolId, data.driverId, 'driver');
    await this.validateStaffMember(schoolId, data.attendantId, 'attendant');

    const conn = await this.db.getConnection();
    try {
      const [existing] = await conn.query<RowDataPacket[]>(
        'SELECT id FROM vehicles WHERE id = ? AND school_id = ? LIMIT 1',
        [vehicleId, schoolId]
      );
      if (existing.length === 0) {
        throw new NotFoundException('Bus not found');
      }

      const [dups] = await conn.query<RowDataPacket[]>(
        `SELECT bus_code AS busCode, registration_number AS registrationNumber
         FROM vehicles
         WHERE ((school_id = ? AND UPPER(bus_code) = ?) OR UPPER(registration_number) = ?)
           AND id != ?
         LIMIT 1`,
        [schoolId, busCode, regNo, vehicleId]
      );
      if (dups.length > 0) {
        if (String(dups[0].busCode).toUpperCase() === busCode) {
          throw new ConflictException(`Bus number ${busCode} already exists.`);
        }
        throw new ConflictException(`Registration number ${regNo} already exists.`);
      }

      await conn.beginTransaction();

      await conn.query(
        `UPDATE vehicles
         SET bus_code = ?, registration_number = ?, capacity = ?, status = ?
         WHERE id = ? AND school_id = ?`,
        [busCode, regNo, data.capacity, data.status, vehicleId, schoolId]
      );

      const [routeRows] = await conn.query<RowDataPacket[]>(
        'SELECT id FROM routes WHERE vehicle_id = ? AND school_id = ? LIMIT 1',
        [vehicleId, schoolId]
      );

      let routeId: number;
      if (routeRows.length > 0) {
        routeId = Number(routeRows[0].id);
        await conn.query('UPDATE routes SET code = ?, name = ? WHERE id = ?', [
          data.routeCode.toUpperCase(),
          data.routeName,
          routeId,
        ]);
      } else {
        const [routeRes] = await conn.query<ResultSetHeader>(
          'INSERT INTO routes (school_id, vehicle_id, code, name) VALUES (?, ?, ?, ?)',
          [schoolId, vehicleId, data.routeCode.toUpperCase(), data.routeName]
        );
        routeId = routeRes.insertId;
      }

      const [existingStops] = await conn.query<RowDataPacket[]>(
        'SELECT id FROM route_stops WHERE route_id = ?',
        [routeId]
      );
      const existingStopIds = new Set(existingStops.map((s) => Number(s.id)));
      const keptStopIds = new Set<number>();

      for (let i = 0; i < data.stops.length; i += 1) {
        const stop = data.stops[i];
        if (stop.id && existingStopIds.has(stop.id)) {
          keptStopIds.add(stop.id);
          await conn.query(
            'UPDATE route_stops SET stop_order = ?, name = ?, scheduled_time = ? WHERE id = ? AND route_id = ?',
            [i + 1, stop.name, stop.scheduledTime, stop.id, routeId]
          );
        } else {
          const [inserted] = await conn.query<ResultSetHeader>(
            'INSERT INTO route_stops (route_id, stop_order, name, scheduled_time) VALUES (?, ?, ?, ?)',
            [routeId, i + 1, stop.name, stop.scheduledTime]
          );
          keptStopIds.add(inserted.insertId);
        }
      }

      const removedStopIds = Array.from(existingStopIds).filter((id) => !keptStopIds.has(id));
      if (removedStopIds.length > 0) {
        const placeholders = removedStopIds.map(() => '?').join(', ');
        const [usedStops] = await conn.query<RowDataPacket[]>(
          `SELECT COUNT(*) AS cnt FROM students WHERE pickup_stop_id IN (${placeholders})`,
          removedStopIds
        );
        if (Number(usedStops[0]?.cnt || 0) > 0) {
          throw new BadRequestException(
            'Cannot delete a stop that has students assigned. Reassign those students first.'
          );
        }
        await conn.query(
          `DELETE FROM route_stops WHERE id IN (${placeholders}) AND route_id = ?`,
          [...removedStopIds, routeId]
        );
      }

      const [tripRows] = await conn.query<RowDataPacket[]>(
        'SELECT id FROM trips WHERE vehicle_id = ? AND school_id = ? ORDER BY id DESC LIMIT 1',
        [vehicleId, schoolId]
      );

      if (data.driverId || data.attendantId) {
        if (tripRows.length > 0) {
          await conn.query(
            `UPDATE trips
             SET route_id = ?, driver_id = ?, attendant_id = ?, trip_type = ?, scheduled_start = ?, next_stop_name = ?
             WHERE id = ?`,
            [
              routeId,
              data.driverId ?? null,
              data.attendantId ?? null,
              data.tripType,
              data.scheduledStart,
              data.stops[0].name,
              tripRows[0].id,
            ]
          );
        } else {
          await conn.query(
            `INSERT INTO trips
               (school_id, route_id, vehicle_id, driver_id, attendant_id, trip_type, status, scheduled_start, next_stop_name, delay_minutes, checklist_done)
             VALUES (?, ?, ?, ?, ?, ?, 'in_progress', ?, ?, 0, 1)`,
            [
              schoolId,
              routeId,
              vehicleId,
              data.driverId ?? null,
              data.attendantId ?? null,
              data.tripType,
              data.scheduledStart,
              data.stops[0].name,
            ]
          );
        }
      } else if (tripRows.length > 0) {
        await conn.query('DELETE FROM trips WHERE id = ?', [tripRows[0].id]);
      }

      await conn.commit();
      return { message: `Bus ${busCode} and route updated.` };
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  }

  async deleteBusAndRoute(schoolId: number, rawId: string) {
    const vehicleId = this.parseId(rawId, 'bus ID');
    const conn = await this.db.getConnection();
    try {
      const [rows] = await conn.query<RowDataPacket[]>(
        'SELECT bus_code AS busCode FROM vehicles WHERE id = ? AND school_id = ? LIMIT 1',
        [vehicleId, schoolId]
      );
      if (rows.length === 0) {
        throw new NotFoundException('Bus not found');
      }

      await conn.beginTransaction();
      await conn.query('DELETE FROM routes WHERE vehicle_id = ? AND school_id = ?', [
        vehicleId,
        schoolId,
      ]);
      await conn.query('DELETE FROM vehicles WHERE id = ? AND school_id = ?', [
        vehicleId,
        schoolId,
      ]);
      await conn.commit();

      return { message: `Bus ${rows[0].busCode} and its route deleted.` };
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  }

  async listStudents(schoolId: number, rawVehicleId?: string) {
    const params: unknown[] = [schoolId];
    let filterSql = '';
    if (rawVehicleId) {
      const vehicleId = this.parseId(rawVehicleId, 'bus ID');
      filterSql = ' AND COALESCE(s.vehicle_id, r.vehicle_id) = ?';
      params.push(vehicleId);
    }

    const rows = await this.db.query<RowDataPacket[]>(
      `SELECT s.id, s.full_name AS fullName, s.grade_section AS gradeSection,
              s.boarding_status AS boardingStatus, s.boarded_at AS boardedAt,
              s.dropped_at AS droppedAt, s.absent_reason AS absentReason,
              s.parent_id AS parentId,
              COALESCE(NULLIF(s.parent_name, ''), pu.full_name, '') AS parentName,
              COALESCE(NULLIF(s.parent_phone, ''), pu.phone, '') AS parentPhone,
              COALESCE(NULLIF(s.parent_email, ''), pu.email, '') AS parentEmail,
              COALESCE(s.vehicle_id, r.vehicle_id) AS vehicleId,
              v.bus_code AS busCode,
              r.id AS routeId, r.code AS routeCode, r.name AS routeName,
              rs.id AS pickupStopId, rs.name AS stopName, rs.stop_order AS stopOrder,
              rs.scheduled_time AS stopTime
       FROM students s
       JOIN routes r ON r.id = s.route_id
       JOIN route_stops rs ON rs.id = s.pickup_stop_id
       LEFT JOIN vehicles v ON v.id = COALESCE(s.vehicle_id, r.vehicle_id)
       LEFT JOIN users pu ON pu.id = s.parent_id
       WHERE s.school_id = ?${filterSql}
       ORDER BY v.bus_code ASC, rs.stop_order ASC, s.full_name ASC`,
      params
    );

    return { students: rows };
  }

  private async resolveBusRouteAndStop(
    schoolId: number,
    vehicleId: number,
    pickupStopId: number
  ): Promise<{ routeId: number }> {
    const routes = await this.db.query<RowDataPacket[]>(
      `SELECT r.id AS routeId
       FROM routes r
       JOIN vehicles v ON v.id = r.vehicle_id
       WHERE v.id = ? AND v.school_id = ? AND r.school_id = ?
       LIMIT 1`,
      [vehicleId, schoolId, schoolId]
    );
    if (routes.length === 0) {
      throw new BadRequestException('Selected bus does not have a route assigned yet.');
    }
    const routeId = Number(routes[0].routeId);

    const stops = await this.db.query<RowDataPacket[]>(
      'SELECT id FROM route_stops WHERE id = ? AND route_id = ? LIMIT 1',
      [pickupStopId, routeId]
    );
    if (stops.length === 0) {
      throw new BadRequestException('Selected stop does not belong to the chosen bus route.');
    }

    return { routeId };
  }

  private async resolveParentLink(
    schoolId: number,
    parentId: number | null | undefined,
    parentPhone: string,
    parentEmail?: string
  ): Promise<number | null> {
    if (parentId) {
      await this.validateStaffMember(schoolId, parentId, 'parent');
      return parentId;
    }

    const email = (parentEmail || '').trim().toLowerCase();
    const rows = await this.db.query<RowDataPacket[]>(
      `SELECT id
       FROM users
       WHERE school_id = ? AND role = 'parent' AND is_active = 1
         AND (phone = ? OR (? != '' AND LOWER(email) = ?))
       LIMIT 1`,
      [schoolId, parentPhone, email, email]
    );
    return rows.length > 0 ? Number(rows[0].id) : null;
  }

  async createStudent(schoolId: number, body: unknown) {
    const data = parseZod(studentSchema, body, 'Invalid student details');
    const { routeId } = await this.resolveBusRouteAndStop(
      schoolId,
      data.vehicleId,
      data.pickupStopId
    );
    const resolvedParentId = await this.resolveParentLink(
      schoolId,
      data.parentId,
      data.parentPhone,
      data.parentEmail
    );

    const res = await this.db.execute(
      `INSERT INTO students
         (school_id, vehicle_id, parent_id, parent_name, parent_phone, parent_email, full_name, grade_section, route_id, pickup_stop_id, boarding_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        schoolId,
        data.vehicleId,
        resolvedParentId,
        data.parentName,
        data.parentPhone,
        data.parentEmail || null,
        data.fullName,
        data.gradeSection,
        routeId,
        data.pickupStopId,
      ]
    );

    return {
      message: `Student ${data.fullName} added.`,
      studentId: res.insertId,
    };
  }

  async updateStudent(schoolId: number, rawId: string, body: unknown) {
    const studentId = this.parseId(rawId, 'student ID');
    const data = parseZod(studentSchema, body, 'Invalid student details');

    const existing = await this.db.query<RowDataPacket[]>(
      'SELECT id FROM students WHERE id = ? AND school_id = ? LIMIT 1',
      [studentId, schoolId]
    );
    if (existing.length === 0) {
      throw new NotFoundException('Student not found');
    }

    const { routeId } = await this.resolveBusRouteAndStop(
      schoolId,
      data.vehicleId,
      data.pickupStopId
    );
    const resolvedParentId = await this.resolveParentLink(
      schoolId,
      data.parentId,
      data.parentPhone,
      data.parentEmail
    );

    await this.db.execute(
      `UPDATE students
       SET vehicle_id = ?, parent_id = ?, parent_name = ?, parent_phone = ?, parent_email = ?,
           full_name = ?, grade_section = ?, route_id = ?, pickup_stop_id = ?,
           boarding_status = COALESCE(?, boarding_status)
       WHERE id = ? AND school_id = ?`,
      [
        data.vehicleId,
        resolvedParentId,
        data.parentName,
        data.parentPhone,
        data.parentEmail || null,
        data.fullName,
        data.gradeSection,
        routeId,
        data.pickupStopId,
        data.boardingStatus ?? null,
        studentId,
        schoolId,
      ]
    );

    return { message: `Student ${data.fullName} updated.` };
  }

  async deleteStudent(schoolId: number, rawId: string) {
    const studentId = this.parseId(rawId, 'student ID');
    const res = await this.db.execute(
      'DELETE FROM students WHERE id = ? AND school_id = ?',
      [studentId, schoolId]
    );
    if (res.affectedRows === 0) {
      throw new NotFoundException('Student not found');
    }
    return { message: 'Student removed.' };
  }
}
