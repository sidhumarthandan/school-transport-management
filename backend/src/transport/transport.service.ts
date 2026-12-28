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

export type TripSessionType = 'morning_pickup' | 'afternoon_drop';

const tripTypeSchema = z.enum(['morning_pickup', 'afternoon_drop']);

function getDefaultTripType(): TripSessionType {
  const now = new Date();
  const minutes = now.getHours() * 60 + now.getMinutes();
  return minutes < 12 * 60 + 30 ? 'morning_pickup' : 'afternoon_drop';
}

function normalizeTripType(raw?: string | null): TripSessionType {
  if (raw === 'morning_pickup' || raw === 'afternoon_drop') return raw;
  return getDefaultTripType();
}

const attendanceSchema = z.object({
  status: z.enum(['pending', 'boarded', 'dropped', 'absent']),
  absentReason: z.string().trim().max(255).optional(),
  tripType: tripTypeSchema.optional(),
  dropStopName: z.string().trim().max(160).optional(),
  receiverName: z.string().trim().max(160).optional(),
});

const bulkAttendanceSchema = z.object({
  action: z.enum(['board_stop', 'board_all', 'drop_all']),
  stopId: z.number().int().positive().optional(),
  tripType: tripTypeSchema.optional(),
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
              drv.full_name AS driverName, drv.phone AS driverPhone,
              att.full_name AS attendantName, att.phone AS attendantPhone
       FROM trips t
       JOIN routes r ON r.id = t.route_id
       JOIN vehicles v ON v.id = t.vehicle_id
       LEFT JOIN users drv ON drv.id = t.driver_id
       LEFT JOIN users att ON att.id = t.attendant_id
       WHERE ${whereClause}
       ORDER BY FIELD(t.status, 'in_progress', 'delayed', 'scheduled', 'completed'), t.id DESC
       LIMIT 1`,
      params
    );

    return rows[0] ?? null;
  }

  private async loadRouteStudents(
    schoolId: number,
    routeId: number,
    tripId: number,
    tripType: TripSessionType
  ) {
    const students = await this.db.query<RowDataPacket[]>(
      `SELECT s.id, s.full_name AS fullName, s.grade_section AS gradeSection,
              COALESCE(sta.status, 'pending') AS boardingStatus,
              s.eta_minutes AS etaMinutes,
              sta.boarded_at AS boardedAt,
              sta.dropped_at AS droppedAt,
              sta.absent_reason AS absentReason,
              sta.drop_stop_name AS dropStopName,
              sta.receiver_name AS receiverName,
              s.parent_id AS parentId,
              COALESCE(NULLIF(s.parent_name, ''), pu.full_name, '') AS parentName,
              COALESCE(NULLIF(s.parent_phone, ''), pu.phone, '') AS parentPhone,
              COALESCE(NULLIF(s.parent_email, ''), pu.email, '') AS parentEmail,
              rs.id AS stopId, rs.stop_order AS stopOrder, rs.name AS stopName,
              rs.scheduled_time AS stopTime
       FROM students s
       JOIN route_stops rs ON rs.id = s.pickup_stop_id
       LEFT JOIN users pu ON pu.id = s.parent_id
       LEFT JOIN student_trip_attendance sta
         ON sta.student_id = s.id
        AND sta.trip_id = ?
        AND sta.trip_type = ?
        AND sta.attendance_date = CURDATE()
       WHERE s.school_id = ? AND s.route_id = ?
       ORDER BY rs.stop_order ASC, s.full_name ASC`,
      [tripId, tripType, schoolId, routeId]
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

  async getStaffDashboard(user: AuthTokenPayload, rawTripType?: string) {
    const trip = await this.resolveAssignedTrip(user);
    const defaultTripType = getDefaultTripType();
    const activeTripType = normalizeTripType(rawTripType);

    const [schoolRow] = await this.db.query<RowDataPacket[]>(
      'SELECT name AS schoolName, emergency_phone AS emergencyPhone FROM schools WHERE id = ? LIMIT 1',
      [user.schoolId]
    );

    if (!trip) {
      return {
        assignedTrip: null,
        tripType: activeTripType,
        defaultTripType,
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
      this.loadRouteStudents(user.schoolId, trip.routeId, trip.id, activeTripType),
      this.db.query<RowDataPacket[]>(
        `SELECT i.id, i.severity, i.title, i.description, i.bus_code AS busCode,
                i.status, i.created_at AS createdAt, u.full_name AS reporterName
         FROM incidents i
         JOIN users u ON u.id = i.reported_by
         WHERE i.school_id = ? AND (i.trip_id = ? OR i.bus_code = ?)
         ORDER BY i.id DESC
         LIMIT 15`,
        [user.schoolId, trip.id, trip.busCode]
      ),
    ]);

    return {
      assignedTrip: { ...trip, tripType: activeTripType },
      tripType: activeTripType,
      defaultTripType,
      stops,
      students: roster.students,
      summary: roster.summary,
      incidents,
      emergencyPhone: schoolRow?.emergencyPhone || '',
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
    const activeTripType = normalizeTripType(data.tripType);

    const rows = await this.db.query<RowDataPacket[]>(
      `SELECT id, route_id AS routeId, full_name AS fullName
       FROM students
       WHERE id = ? AND school_id = ?
       LIMIT 1`,
      [studentId, user.schoolId]
    );
    const student = rows[0];
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    const trip = await this.resolveAssignedTrip(user);
    if (user.role !== 'admin' && (!trip || Number(trip.routeId) !== Number(student.routeId))) {
      throw new ForbiddenException('Student is not on your assigned bus route.');
    }

    let resolvedTripId = trip?.id ?? null;
    if (!resolvedTripId) {
      const [routeTrip] = await this.db.query<RowDataPacket[]>(
        `SELECT id FROM trips WHERE school_id = ? AND route_id = ? ORDER BY id DESC LIMIT 1`,
        [user.schoolId, student.routeId]
      );
      resolvedTripId = routeTrip?.id ?? null;
    }
    if (!resolvedTripId) {
      throw new NotFoundException('No active trip found for this student route.');
    }

    const [existingAttendance] = await this.db.query<RowDataPacket[]>(
      `SELECT status FROM student_trip_attendance
       WHERE student_id = ? AND trip_id = ? AND trip_type = ? AND attendance_date = CURDATE()
       LIMIT 1`,
      [studentId, resolvedTripId, activeTripType]
    );
    const currentStatus = String(existingAttendance?.status || 'pending');

    if (data.status === 'dropped' && currentStatus === 'absent') {
      throw new BadRequestException('Cannot mark an absent student as deboarded.');
    }

    if (data.status === 'boarded') {
      await this.db.execute(
        `INSERT INTO student_trip_attendance
           (school_id, trip_id, student_id, trip_type, attendance_date, status, boarded_at, dropped_at, absent_reason, marked_by)
         VALUES (?, ?, ?, ?, CURDATE(), 'boarded', NOW(), NULL, NULL, ?)
         ON DUPLICATE KEY UPDATE
           status = 'boarded',
           boarded_at = COALESCE(boarded_at, NOW()),
           dropped_at = NULL,
           absent_reason = NULL,
           marked_by = VALUES(marked_by)`,
        [user.schoolId, resolvedTripId, studentId, activeTripType, user.userId]
      );
      await this.db.execute(
        `UPDATE students
         SET boarding_status = 'boarded', boarded_at = COALESCE(boarded_at, NOW()), dropped_at = NULL, absent_reason = NULL
         WHERE id = ? AND school_id = ?`,
        [studentId, user.schoolId]
      );
    } else if (data.status === 'dropped') {
      await this.db.execute(
        `INSERT INTO student_trip_attendance
           (school_id, trip_id, student_id, trip_type, attendance_date, status, boarded_at, dropped_at, drop_stop_name, receiver_name, absent_reason, marked_by)
         VALUES (?, ?, ?, ?, CURDATE(), 'dropped', NOW(), NOW(), ?, ?, NULL, ?)
         ON DUPLICATE KEY UPDATE
           status = 'dropped',
           boarded_at = COALESCE(boarded_at, NOW()),
           dropped_at = NOW(),
           drop_stop_name = VALUES(drop_stop_name),
           receiver_name = VALUES(receiver_name),
           absent_reason = NULL,
           marked_by = VALUES(marked_by)`,
        [
          user.schoolId,
          resolvedTripId,
          studentId,
          activeTripType,
          data.dropStopName || null,
          data.receiverName || null,
          user.userId,
        ]
      );
      await this.db.execute(
        `UPDATE students
         SET boarding_status = 'dropped', boarded_at = COALESCE(boarded_at, NOW()), dropped_at = NOW(), absent_reason = NULL
         WHERE id = ? AND school_id = ?`,
        [studentId, user.schoolId]
      );
    } else if (data.status === 'absent') {
      const reason = data.absentReason || 'Not present at stop';
      await this.db.execute(
        `INSERT INTO student_trip_attendance
           (school_id, trip_id, student_id, trip_type, attendance_date, status, boarded_at, dropped_at, absent_reason, marked_by)
         VALUES (?, ?, ?, ?, CURDATE(), 'absent', NULL, NULL, ?, ?)
         ON DUPLICATE KEY UPDATE
           status = 'absent',
           boarded_at = NULL,
           dropped_at = NULL,
           absent_reason = VALUES(absent_reason),
           marked_by = VALUES(marked_by)`,
        [user.schoolId, resolvedTripId, studentId, activeTripType, reason, user.userId]
      );
      await this.db.execute(
        `UPDATE students
         SET boarding_status = 'absent', boarded_at = NULL, dropped_at = NULL, absent_reason = ?
         WHERE id = ? AND school_id = ?`,
        [reason, studentId, user.schoolId]
      );
    } else {
      await this.db.execute(
        `INSERT INTO student_trip_attendance
           (school_id, trip_id, student_id, trip_type, attendance_date, status, boarded_at, dropped_at, drop_stop_name, receiver_name, absent_reason, marked_by)
         VALUES (?, ?, ?, ?, CURDATE(), 'pending', NULL, NULL, NULL, NULL, NULL, ?)
         ON DUPLICATE KEY UPDATE
           status = 'pending',
           boarded_at = NULL,
           dropped_at = NULL,
           drop_stop_name = NULL,
           receiver_name = NULL,
           absent_reason = NULL,
           marked_by = VALUES(marked_by)`,
        [user.schoolId, resolvedTripId, studentId, activeTripType, user.userId]
      );
      await this.db.execute(
        `UPDATE students
         SET boarding_status = 'pending', boarded_at = NULL, dropped_at = NULL, absent_reason = NULL
         WHERE id = ? AND school_id = ?`,
        [studentId, user.schoolId]
      );
    }

    const roster = await this.loadRouteStudents(
      user.schoolId,
      Number(student.routeId),
      resolvedTripId,
      activeTripType
    );
    const updatedStudent = roster.students.find((s) => Number(s.id) === studentId) || null;

    return {
      message: `${student.fullName} marked as ${data.status}.`,
      student: updatedStudent,
      summary: roster.summary,
      tripType: activeTripType,
    };
  }

  async bulkAttendance(user: AuthTokenPayload, body: unknown) {
    const data = parseZod(bulkAttendanceSchema, body, 'Invalid bulk attendance request');
    const activeTripType = normalizeTripType(data.tripType);
    const trip = await this.resolveAssignedTrip(user);
    if (!trip) {
      throw new NotFoundException('No active trip assigned.');
    }

    let updatedCount = 0;
    if (data.action === 'board_stop') {
      if (!data.stopId) {
        throw new BadRequestException('stopId is required for stop boarding.');
      }
      const pendingRows = await this.db.query<RowDataPacket[]>(
        `SELECT s.id
         FROM students s
         LEFT JOIN student_trip_attendance sta
           ON sta.student_id = s.id
          AND sta.trip_id = ?
          AND sta.trip_type = ?
          AND sta.attendance_date = CURDATE()
         WHERE s.school_id = ? AND s.route_id = ? AND s.pickup_stop_id = ?
           AND COALESCE(sta.status, 'pending') = 'pending'`,
        [trip.id, activeTripType, user.schoolId, trip.routeId, data.stopId]
      );

      for (const row of pendingRows) {
        await this.db.execute(
          `INSERT INTO student_trip_attendance
             (school_id, trip_id, student_id, trip_type, attendance_date, status, boarded_at, dropped_at, absent_reason, marked_by)
           VALUES (?, ?, ?, ?, CURDATE(), 'boarded', NOW(), NULL, NULL, ?)
           ON DUPLICATE KEY UPDATE
             status = 'boarded',
             boarded_at = COALESCE(boarded_at, NOW()),
             dropped_at = NULL,
             absent_reason = NULL,
             marked_by = VALUES(marked_by)`,
          [user.schoolId, trip.id, row.id, activeTripType, user.userId]
        );
        await this.db.execute(
          `UPDATE students
           SET boarding_status = 'boarded', boarded_at = COALESCE(boarded_at, NOW()), dropped_at = NULL, absent_reason = NULL
           WHERE id = ? AND school_id = ?`,
          [row.id, user.schoolId]
        );
        updatedCount += 1;
      }
    } else if (data.action === 'board_all') {
      const pendingRows = await this.db.query<RowDataPacket[]>(
        `SELECT s.id
         FROM students s
         LEFT JOIN student_trip_attendance sta
           ON sta.student_id = s.id
          AND sta.trip_id = ?
          AND sta.trip_type = ?
          AND sta.attendance_date = CURDATE()
         WHERE s.school_id = ? AND s.route_id = ?
           AND COALESCE(sta.status, 'pending') = 'pending'`,
        [trip.id, activeTripType, user.schoolId, trip.routeId]
      );

      for (const row of pendingRows) {
        await this.db.execute(
          `INSERT INTO student_trip_attendance
             (school_id, trip_id, student_id, trip_type, attendance_date, status, boarded_at, dropped_at, absent_reason, marked_by)
           VALUES (?, ?, ?, ?, CURDATE(), 'boarded', NOW(), NULL, NULL, ?)
           ON DUPLICATE KEY UPDATE
             status = 'boarded',
             boarded_at = COALESCE(boarded_at, NOW()),
             dropped_at = NULL,
             absent_reason = NULL,
             marked_by = VALUES(marked_by)`,
          [user.schoolId, trip.id, row.id, activeTripType, user.userId]
        );
        await this.db.execute(
          `UPDATE students
           SET boarding_status = 'boarded', boarded_at = COALESCE(boarded_at, NOW()), dropped_at = NULL, absent_reason = NULL
           WHERE id = ? AND school_id = ?`,
          [row.id, user.schoolId]
        );
        updatedCount += 1;
      }
    } else {
      const boardedRows = await this.db.query<RowDataPacket[]>(
        `SELECT sta.student_id AS id
         FROM student_trip_attendance sta
         JOIN students s ON s.id = sta.student_id
         WHERE sta.school_id = ? AND s.route_id = ?
           AND sta.trip_id = ? AND sta.trip_type = ?
           AND sta.attendance_date = CURDATE()
           AND sta.status = 'boarded'`,
        [user.schoolId, trip.routeId, trip.id, activeTripType]
      );

      for (const row of boardedRows) {
        await this.db.execute(
          `UPDATE student_trip_attendance
           SET status = 'dropped', dropped_at = NOW(), marked_by = ?
           WHERE student_id = ? AND trip_id = ? AND trip_type = ? AND attendance_date = CURDATE()`,
          [user.userId, row.id, trip.id, activeTripType]
        );
        await this.db.execute(
          `UPDATE students SET boarding_status = 'dropped', dropped_at = NOW() WHERE id = ? AND school_id = ?`,
          [row.id, user.schoolId]
        );
        updatedCount += 1;
      }
    }

    const roster = await this.loadRouteStudents(
      user.schoolId,
      trip.routeId,
      trip.id,
      activeTripType
    );
    return {
      message:
        data.action === 'board_stop'
          ? `Boarded ${updatedCount} pending student(s) at selected stop.`
          : data.action === 'board_all'
          ? `Boarded ${updatedCount} pending student(s) for ${
              activeTripType === 'morning_pickup' ? 'morning pickup' : 'afternoon drop'
            }.`
          : activeTripType === 'morning_pickup'
          ? `Dropped ${updatedCount} student(s) at school.`
          : `Deboarded ${updatedCount} boarded student(s).`,
      updatedCount,
      students: roster.students,
      summary: roster.summary,
      tripType: activeTripType,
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
              i.status, i.created_at AS createdAt, u.full_name AS reporterName
       FROM incidents i
       JOIN users u ON u.id = i.reported_by
       WHERE ${where}
       ORDER BY i.id DESC
       LIMIT 20`,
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

  async resolveSos(user: AuthTokenPayload, rawId: string) {
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      throw new BadRequestException('Invalid incident ID');
    }

    const res = await this.db.execute(
      "UPDATE incidents SET status = 'resolved' WHERE id = ? AND school_id = ?",
      [id, user.schoolId]
    );
    if (res.affectedRows === 0) {
      throw new NotFoundException('Incident not found');
    }

    return { message: 'Incident marked as resolved.' };
  }

  async getAttendantRequests(user: AuthTokenPayload) {
    const trip = await this.resolveAssignedTrip(user);
    if (!trip) {
      return {
        requests: [],
        summary: {
          total: 0,
          todayCount: 0,
          leaveCount: 0,
          stopChangeCount: 0,
          approvedCount: 0,
          pendingCount: 0,
        },
      };
    }

    const rows = await this.db.query<RowDataPacket[]>(
      `SELECT tr.id,
              tr.student_id AS studentId,
              s.full_name AS studentName,
              s.grade_section AS gradeSection,
              rs.name AS stopName,
              rs.stop_order AS stopOrder,
              COALESCE(NULLIF(s.parent_name, ''), pu.full_name, '') AS parentName,
              COALESCE(NULLIF(s.parent_phone, ''), pu.phone, '') AS parentPhone,
              tr.request_type AS type,
              tr.trips_affected AS tripsAffected,
              tr.status,
              DATE_FORMAT(COALESCE(tr.start_date, tr.effective_date), '%Y-%m-%d') AS startDate,
              DATE_FORMAT(COALESCE(tr.end_date, tr.effective_date), '%Y-%m-%d') AS endDate,
              DATE_FORMAT(tr.effective_date, '%Y-%m-%d') AS effectiveDate,
              tr.temporary_stop AS temporaryStop,
              tr.authorized_receiver AS authorizedReceiver,
              tr.reason,
              tr.admin_remarks AS adminRemarks,
              tr.created_at AS createdAt,
              (COALESCE(tr.start_date, tr.effective_date) <= CURDATE()
               AND COALESCE(tr.end_date, tr.effective_date) >= CURDATE()) AS isToday
       FROM transport_requests tr
       JOIN students s ON s.id = tr.student_id
       LEFT JOIN route_stops rs ON rs.id = s.pickup_stop_id
       LEFT JOIN users pu ON pu.id = s.parent_id
       WHERE tr.school_id = ?
         AND s.route_id = ?
         AND tr.request_type IN ('leave', 'pickup_change')
         AND tr.status IN ('approved', 'confirmed', 'pending')
         AND COALESCE(tr.end_date, tr.effective_date) >= CURDATE()
       ORDER BY isToday DESC,
                FIELD(tr.status, 'approved', 'confirmed', 'pending'),
                COALESCE(tr.start_date, tr.effective_date) ASC,
                tr.id DESC`,
      [user.schoolId, trip.routeId]
    );

    const requests = rows.map((row) => ({
      ...row,
      type: String(row.type),
      status: String(row.status),
      isToday: Boolean(row.isToday),
    }));

    const summary = requests.reduce(
      (acc, r) => {
        acc.total += 1;
        if (r.isToday) acc.todayCount += 1;
        if (r.type === 'leave') acc.leaveCount += 1;
        else if (r.type === 'pickup_change') acc.stopChangeCount += 1;
        if (r.status === 'approved' || r.status === 'confirmed') acc.approvedCount += 1;
        else if (r.status === 'pending') acc.pendingCount += 1;
        return acc;
      },
      {
        total: 0,
        todayCount: 0,
        leaveCount: 0,
        stopChangeCount: 0,
        approvedCount: 0,
        pendingCount: 0,
      }
    );

    return { requests, summary };
  }
}
