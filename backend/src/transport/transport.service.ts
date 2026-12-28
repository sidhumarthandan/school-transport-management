import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { RowDataPacket } from 'mysql2';
import { z } from 'zod';
import { AuthTokenPayload } from '../common/types/auth.types';
import { parseZod } from '../common/utils/zod';
import { DatabaseService } from '../database/database.service';

const attendanceSchema = z.object({
  status: z.enum(['pending', 'boarded', 'dropped', 'absent']),
  absentReason: z.string().trim().max(255).optional(),
});

const bulkAttendanceSchema = z.object({
  action: z.enum(['board_stop', 'drop_all']),
  stopId: z.number().int().positive().optional(),
});

const createSosSchema = z.object({
  title: z.string().trim().min(3, 'SOS alert title is required').max(180),
  description: z.string().trim().max(500).optional(),
  severity: z.enum(['sos', 'high', 'medium']).optional().default('sos'),
  tripId: z.number().int().positive().optional(),
  busCode: z.string().trim().max(32).optional(),
});

export interface TripContextRow extends RowDataPacket {
  id: number;
  routeId: number;
  vehicleId: number;
  tripType: string;
  status: string;
  scheduledStart: string;
  nextStopName: string;
  delayMinutes: number;
  routeCode: string;
  routeName: string;
  busCode: string;
  registrationNumber: string;
  driverName: string | null;
  driverPhone: string | null;
  attendantName: string | null;
  attendantPhone: string | null;
}

@Injectable()
export class TransportService {
  constructor(private readonly db: DatabaseService) {}

  private async resolveAssignedTrip(user: AuthTokenPayload): Promise<TripContextRow | null> {
    let whereClause = 't.school_id = ?';
    const params: unknown[] = [user.schoolId];

    if (user.role === 'attendant') {
      whereClause = 't.school_id = ? AND t.attendant_id = ?';
      params.push(user.userId);
    } else if (user.role === 'driver') {
      whereClause = 't.school_id = ? AND t.driver_id = ?';
      params.push(user.userId);
    }

    const rows = await this.db.query<TripContextRow[]>(
      `SELECT t.id, t.route_id AS routeId, t.vehicle_id AS vehicleId,
              t.trip_type AS tripType, t.status, t.scheduled_start AS scheduledStart,
              t.next_stop_name AS nextStopName, t.delay_minutes AS delayMinutes,
              r.code AS routeCode, r.name AS routeName,
              v.bus_code AS busCode, v.registration_number AS registrationNumber,
              trip_drv.full_name AS driverName, trip_drv.phone AS driverPhone,
              att.full_name AS attendantName, att.phone AS attendantPhone
       FROM trips t
       JOIN routes r ON r.id = t.route_id
       JOIN vehicles v ON v.id = t.vehicle_id
       LEFT JOIN users trip_drv ON trip_drv.id = t.driver_id
       LEFT JOIN users att ON att.id = t.attendant_id
       WHERE ${whereClause}
       ORDER BY FIELD(t.status, 'in_progress', 'delayed', 'scheduled', 'completed'), t.id DESC
       LIMIT 1`,
      params
    );

    return rows[0] ?? null;
  }

  private async loadRouteStudents(schoolId: number, routeId: number) {
    const students = await this.db.query<RowDataPacket[]>(
      `SELECT s.id, s.full_name AS fullName, s.grade_section AS gradeSection,
              s.boarding_status AS boardingStatus, s.eta_minutes AS etaMinutes,
              s.boarded_at AS boardedAt, s.dropped_at AS droppedAt,
              s.absent_reason AS absentReason,
              s.parent_id AS parentId,
              COALESCE(NULLIF(s.parent_name, ''), pu.full_name, '') AS parentName,
              COALESCE(NULLIF(s.parent_phone, ''), pu.phone, '') AS parentPhone,
              COALESCE(NULLIF(s.parent_email, ''), pu.email, '') AS parentEmail,
              rs.id AS stopId, rs.stop_order AS stopOrder, rs.name AS stopName,
              rs.scheduled_time AS stopTime
       FROM students s
       JOIN route_stops rs ON rs.id = s.pickup_stop_id
       LEFT JOIN users pu ON pu.id = s.parent_id
       WHERE s.school_id = ? AND s.route_id = ?
       ORDER BY rs.stop_order ASC, s.full_name ASC`,
      [schoolId, routeId]
    );

    const summary = students.reduce(
      (acc, st) => {
        acc.total += 1;
        if (st.boardingStatus === 'boarded') acc.boarded += 1;
        else if (st.boardingStatus === 'dropped') acc.dropped += 1;
        else if (st.boardingStatus === 'absent') acc.absent += 1;
        else acc.pending += 1;
        return acc;
      },
      { total: 0, boarded: 0, pending: 0, dropped: 0, absent: 0 }
    );

    return { students, summary };
  }

  async getStaffDashboard(user: AuthTokenPayload) {
    const trip = await this.resolveAssignedTrip(user);

    const [schoolRow] = await this.db.query<RowDataPacket[]>(
      'SELECT name AS schoolName, emergency_phone AS emergencyPhone FROM schools WHERE id = ? LIMIT 1',
      [user.schoolId]
    );

    if (!trip) {
      return {
        assignedTrip: null,
        stops: [],
        students: [],
        summary: { total: 0, boarded: 0, pending: 0, dropped: 0, absent: 0 },
        incidents: [],
        emergencyPhone: schoolRow?.emergencyPhone || '',
      };
    }

    const [stops, roster, incidents] = await Promise.all([
      this.db.query<RowDataPacket[]>(
        `SELECT id, stop_order AS stopOrder, name, scheduled_time AS scheduledTime
         FROM route_stops
         WHERE route_id = ?
         ORDER BY stop_order ASC, id ASC`,
        [trip.routeId]
      ),
      this.loadRouteStudents(user.schoolId, trip.routeId),
      this.db.query<RowDataPacket[]>(
        `SELECT i.id, i.severity, i.title, i.description, i.bus_code AS busCode,
                i.status, i.created_at AS createdAt, i.resolution_note AS resolutionNote,
                u.full_name AS reporterName
         FROM incidents i
         JOIN users u ON u.id = i.reported_by
         WHERE i.school_id = ? AND (i.trip_id = ? OR i.bus_code = ?) AND i.deleted_at IS NULL
         ORDER BY i.id DESC
         LIMIT 15`,
        [user.schoolId, trip.id, trip.busCode]
      ),
    ]);

    return {
      assignedTrip: trip,
      stops,
      students: roster.students,
      summary: roster.summary,
      incidents,
      emergencyPhone: schoolRow?.emergencyPhone || '',
      emergencyContacts: await this.db.query<RowDataPacket[]>(
        'SELECT id, label, phone FROM emergency_contacts WHERE school_id = ? ORDER BY id ASC',
        [user.schoolId]
      ),
    };
  }

  async updateStudentAttendance(
    user: AuthTokenPayload,
    rawStudentId: string,
    body: unknown
  ) {
    const studentId = Number(rawStudentId);
    if (!Number.isInteger(studentId) || studentId <= 0) {
      throw new BadRequestException('Invalid student ID');
    }

    const data = parseZod(attendanceSchema, body, 'Invalid attendance update');

    const rows = await this.db.query<RowDataPacket[]>(
      `SELECT id, route_id AS routeId, boarding_status AS boardingStatus, full_name AS fullName
       FROM students
       WHERE id = ? AND school_id = ?
       LIMIT 1`,
      [studentId, user.schoolId]
    );
    const student = rows[0];
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    if (user.role !== 'admin') {
      const trip = await this.resolveAssignedTrip(user);
      if (!trip || Number(trip.routeId) !== Number(student.routeId)) {
        throw new ForbiddenException('Student is not on your assigned bus route.');
      }
    }

    if (data.status === 'dropped' && student.boardingStatus === 'absent') {
      throw new BadRequestException('Cannot mark an absent student as deboarded.');
    }

    if (data.status === 'boarded') {
      await this.db.execute(
        `UPDATE students
         SET boarding_status = 'boarded',
             boarded_at = COALESCE(boarded_at, NOW()),
             dropped_at = NULL,
             absent_reason = NULL
         WHERE id = ? AND school_id = ?`,
        [studentId, user.schoolId]
      );
    } else if (data.status === 'dropped') {
      await this.db.execute(
        `UPDATE students
         SET boarding_status = 'dropped',
             boarded_at = COALESCE(boarded_at, NOW()),
             dropped_at = NOW(),
             absent_reason = NULL
         WHERE id = ? AND school_id = ?`,
        [studentId, user.schoolId]
      );
    } else if (data.status === 'absent') {
      await this.db.execute(
        `UPDATE students
         SET boarding_status = 'absent',
             boarded_at = NULL,
             dropped_at = NULL,
             absent_reason = ?
         WHERE id = ? AND school_id = ?`,
        [data.absentReason || 'Not present at stop', studentId, user.schoolId]
      );
    } else {
      await this.db.execute(
        `UPDATE students
         SET boarding_status = 'pending',
             boarded_at = NULL,
             dropped_at = NULL,
             absent_reason = NULL
         WHERE id = ? AND school_id = ?`,
        [studentId, user.schoolId]
      );
    }

    const roster = await this.loadRouteStudents(user.schoolId, Number(student.routeId));
    const updatedStudent = roster.students.find((s) => Number(s.id) === studentId) || null;

    return {
      message: `${student.fullName} marked as ${data.status}.`,
      student: updatedStudent,
      summary: roster.summary,
    };
  }

  async bulkAttendance(user: AuthTokenPayload, body: unknown) {
    const data = parseZod(bulkAttendanceSchema, body, 'Invalid bulk attendance request');
    const trip = await this.resolveAssignedTrip(user);
    if (!trip) {
      throw new NotFoundException('No active trip assigned.');
    }

    let updatedCount = 0;
    if (data.action === 'board_stop') {
      if (!data.stopId) {
        throw new BadRequestException('stopId is required for stop boarding.');
      }
      const res = await this.db.execute(
        `UPDATE students
         SET boarding_status = 'boarded',
             boarded_at = COALESCE(boarded_at, NOW()),
             dropped_at = NULL,
             absent_reason = NULL
         WHERE school_id = ? AND route_id = ? AND pickup_stop_id = ? AND boarding_status = 'pending'`,
        [user.schoolId, trip.routeId, data.stopId]
      );
      updatedCount = res.affectedRows;
    } else {
      const res = await this.db.execute(
        `UPDATE students
         SET boarding_status = 'dropped',
             dropped_at = NOW()
         WHERE school_id = ? AND route_id = ? AND boarding_status = 'boarded'`,
        [user.schoolId, trip.routeId]
      );
      updatedCount = res.affectedRows;
    }

    const roster = await this.loadRouteStudents(user.schoolId, trip.routeId);
    return {
      message:
        data.action === 'board_stop'
          ? `Boarded ${updatedCount} pending student(s) at selected stop.`
          : `Deboarded ${updatedCount} boarded student(s).`,
      updatedCount,
      students: roster.students,
      summary: roster.summary,
    };
  }

  async listSos(user: AuthTokenPayload) {
    const trip = await this.resolveAssignedTrip(user);
    const [schoolRow] = await this.db.query<RowDataPacket[]>(
      'SELECT emergency_phone AS emergencyPhone FROM schools WHERE id = ? LIMIT 1',
      [user.schoolId]
    );

    const where =
      user.role === 'admin' || !trip
        ? 'i.school_id = ?'
        : 'i.school_id = ? AND (i.trip_id = ? OR i.bus_code = ?)';
    const params =
      user.role === 'admin' || !trip ? [user.schoolId] : [user.schoolId, trip.id, trip.busCode];

    const incidents = await this.db.query<RowDataPacket[]>(
      `SELECT i.id, i.severity, i.title, i.description, i.bus_code AS busCode,
              i.status, i.created_at AS createdAt, i.resolution_note AS resolutionNote,
              u.full_name AS reporterName, u.phone AS reporterPhone,
              u.email AS reporterEmail, u.role AS reporterRole,
              v.registration_number AS registrationNumber,
              r.code AS routeCode, r.name AS routeName,
              v.latitude AS currentLat, v.longitude AS currentLng,
              t.next_stop_name AS nextStopName, t.trip_type AS tripType,
              trip_drv.full_name AS driverName, trip_drv.phone AS driverPhone,
              att.full_name AS attendantName, att.phone AS attendantPhone,
              (SELECT COUNT(*) FROM students s
               WHERE s.route_id = r.id AND s.boarding_status = 'boarded') AS boardedCount
       FROM incidents i
       JOIN users u ON u.id = i.reported_by
       LEFT JOIN trips t ON t.id = i.trip_id
       LEFT JOIN routes r ON r.id = t.route_id
       LEFT JOIN vehicles v ON v.id = t.vehicle_id OR (t.vehicle_id IS NULL AND v.bus_code = i.bus_code AND v.school_id = i.school_id)
       LEFT JOIN users trip_drv ON trip_drv.id = t.driver_id
       LEFT JOIN users att ON att.id = t.attendant_id
       WHERE ${where} AND i.deleted_at IS NULL
       ORDER BY i.id DESC
       LIMIT 50`,
      params
    );

    return {
      incidents,
      emergencyPhone: schoolRow?.emergencyPhone || '',
      busCode: trip?.busCode || null,
      tripId: trip?.id || null,
    };
  }

  async createSos(user: AuthTokenPayload, body: unknown) {
    const data = parseZod(createSosSchema, body, 'Invalid SOS alert payload');
    const trip = await this.resolveAssignedTrip(user);

    const tripId = data.tripId ?? trip?.id ?? null;
    const busCode = data.busCode || trip?.busCode || null;

    const res = await this.db.execute(
      `INSERT INTO incidents (school_id, trip_id, bus_code, reported_by, severity, title, description, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'open')`,
      [
        user.schoolId,
        tripId,
        busCode,
        user.userId,
        data.severity,
        data.title,
        data.description || null,
      ]
    );

    const busLabel = busCode ? ` (${busCode})` : '';
    await this.db.execute(
      `INSERT INTO alerts (school_id, role_target, title, message, severity)
       VALUES (?, 'admin', ?, ?, 'critical')`,
      [
        user.schoolId,
        `SOS${busLabel}: ${data.title}`,
        data.description || `Emergency alert reported by ${user.email}.`,
      ]
    );

    console.log(
      `\n[SOS ALERT] Severity: ${data.severity} | Bus: ${busCode || 'N/A'} | By: ${user.email} | Title: ${data.title}\n`
    );

    const [created] = await this.db.query<RowDataPacket[]>(
      `SELECT i.id, i.severity, i.title, i.description, i.bus_code AS busCode,
              i.status, i.created_at AS createdAt, u.full_name AS reporterName
       FROM incidents i
       JOIN users u ON u.id = i.reported_by
       WHERE i.id = ? LIMIT 1`,
      [res.insertId]
    );

    return {
      message: 'SOS alert sent to school transport control.',
      incident: created,
    };
  }

  async resolveSos(user: AuthTokenPayload, rawId: string, rawNote?: string) {
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      throw new BadRequestException('Invalid incident ID');
    }

    const note = typeof rawNote === 'string' && rawNote.trim() ? rawNote.trim().slice(0, 255) : null;

    const res = await this.db.execute(
      "UPDATE incidents SET status = 'resolved', resolution_note = COALESCE(?, resolution_note) WHERE id = ? AND school_id = ?",
      [note, id, user.schoolId]
    );
    if (res.affectedRows === 0) {
      throw new NotFoundException('Incident not found');
    }

    return { message: 'Incident marked as resolved.' };
  }

  async deleteSos(user: AuthTokenPayload, rawId: string) {
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      throw new BadRequestException('Invalid incident ID');
    }

    const isAdmin = user.role === 'admin';
    const sql = isAdmin
      ? 'UPDATE incidents SET deleted_at = NOW() WHERE id = ? AND school_id = ? AND deleted_at IS NULL'
      : 'UPDATE incidents SET deleted_at = NOW() WHERE id = ? AND school_id = ? AND reported_by = ? AND deleted_at IS NULL';
    const params = isAdmin ? [id, user.schoolId] : [id, user.schoolId, user.userId];

    const res = await this.db.execute(sql, params);
    if (res.affectedRows === 0) {
      throw new NotFoundException('Incident not found or not permitted to delete');
    }

    return { message: 'SOS alert deleted.' };
  }

  async notifyParentsForSos(user: AuthTokenPayload, rawId: string) {
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      throw new BadRequestException('Invalid incident ID');
    }

    const [incident] = await this.db.query<RowDataPacket[]>(
      'SELECT id, title, description, bus_code AS busCode FROM incidents WHERE id = ? AND school_id = ? AND deleted_at IS NULL LIMIT 1',
      [id, user.schoolId]
    );
    if (!incident) {
      throw new NotFoundException('Incident not found');
    }

    const busLabel = incident.busCode ? ` (${incident.busCode})` : '';
    await this.db.execute(
      `INSERT INTO alerts (school_id, role_target, bus_code, title, message, severity)
       VALUES (?, 'parent', ?, ?, ?, 'warning')`,
      [
        user.schoolId,
        incident.busCode || null,
        `Bus Update${busLabel}: ${incident.title}`,
        incident.description || 'Please check live bus tracking for the latest status.',
      ]
    );

    return { message: 'Parents notified.' };
  }

  async updateTripStatus(user: AuthTokenPayload, body: unknown) {
    const schema = z.object({
      status: z.enum(['scheduled', 'in_progress', 'completed']).optional(),
      tripType: z.enum(['morning_pickup', 'evening_drop']).optional(),
      nextStopName: z.string().trim().min(1).max(120).optional(),
      delayMinutes: z.number().int().min(0).max(180).optional(),
    });
    const data = parseZod(schema, body, 'Invalid trip update payload');
    const trip = await this.resolveAssignedTrip(user);
    if (!trip) {
      throw new NotFoundException('No assigned trip found');
    }

    const nextStatus = data.status ?? trip.status;
    const nextType = data.tripType ?? trip.tripType;
    const nextStop = data.nextStopName ?? trip.nextStopName;
    const nextDelay = data.delayMinutes ?? trip.delayMinutes;

    await this.db.execute(
      'UPDATE trips SET status = ?, trip_type = ?, next_stop_name = ?, delay_minutes = ? WHERE id = ? AND school_id = ?',
      [nextStatus, nextType, nextStop, nextDelay, trip.id, user.schoolId]
    );

    return {
      message: 'Trip updated.',
      status: nextStatus,
      tripType: nextType,
      nextStopName: nextStop,
      delayMinutes: nextDelay,
    };
  }

  async listEmergencyContacts(user: AuthTokenPayload) {
    const contacts = await this.db.query<RowDataPacket[]>(
      'SELECT id, label, phone, created_at AS createdAt FROM emergency_contacts WHERE school_id = ? ORDER BY id ASC',
      [user.schoolId]
    );
    return { contacts };
  }

  async createEmergencyContact(user: AuthTokenPayload, body: unknown) {
    const schema = z.object({
      label: z.string().trim().min(2, 'Label is required').max(100),
      phone: z.string().trim().min(3, 'Phone is required').max(40),
    });
    const data = parseZod(schema, body, 'Invalid emergency contact');
    const res = await this.db.execute(
      'INSERT INTO emergency_contacts (school_id, label, phone) VALUES (?, ?, ?)',
      [user.schoolId, data.label, data.phone]
    );
    return {
      message: 'Emergency contact added.',
      contact: { id: res.insertId, label: data.label, phone: data.phone },
    };
  }

  async deleteEmergencyContact(user: AuthTokenPayload, rawId: string) {
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      throw new BadRequestException('Invalid contact ID');
    }
    const res = await this.db.execute(
      'DELETE FROM emergency_contacts WHERE id = ? AND school_id = ?',
      [id, user.schoolId]
    );
    if (res.affectedRows === 0) {
      throw new NotFoundException('Emergency contact not found');
    }
    return { message: 'Emergency contact deleted.' };
  }
}
