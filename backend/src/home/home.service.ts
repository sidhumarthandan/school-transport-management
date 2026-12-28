import { Injectable } from '@nestjs/common';
import { RowDataPacket } from 'mysql2';
import { PARENT_HOME_LIMITS } from '../constants/api.constants';
import { ALERT_TARGETS, TRIP_PRIORITY_ORDER, USER_ROLES } from '../constants/domain.constants';
import { PARENT_HOME_QUERIES } from '../constants/homeQueries.constants';
import { DatabaseService } from '../database/database.service';
import {
  buildParentRouteStops,
  maskPhoneNumber,
  RouteStopRecord,
} from '../utils/formatters';
import { resolveGpsStatus } from '../utils/geofence';

interface ParentChildRow extends RowDataPacket {
  id: number;
  fullName: string;
  gradeSection: string;
  boardingStatus: string;
  etaMinutes: number;
  pickupStopId: number;
  pickupStopName: string;
  pickupTime: string;
  routeId: number;
  routeCode: string;
  routeName: string;
  busCode: string | null;
  registrationNumber: string | null;
  gpsStatus: string | null;
  lastGpsAt: string | null;
  gpsAgeSeconds: number | null;
  tripId: number | null;
  tripType: string | null;
  tripStatus: string | null;
  scheduledStart: string | null;
  nextStopName: string | null;
  delayMinutes: number | null;
  driverName: string | null;
  driverPhone: string | null;
  attendantName: string | null;
  attendantPhone: string | null;
}

@Injectable()
export class HomeService {
  constructor(private readonly db: DatabaseService) {}

  async getAdminHome(schoolId: number) {
    const [tripStats] = await this.db.query<RowDataPacket[]>(
      `SELECT
        SUM(CASE WHEN status IN ('in_progress', 'delayed') THEN 1 ELSE 0 END) AS activeTrips,
        SUM(CASE WHEN status = 'delayed' THEN 1 ELSE 0 END) AS delayedTrips
       FROM trips WHERE school_id = ?`,
      [schoolId]
    );

    const [vehicleStats] = await this.db.query<RowDataPacket[]>(
      `SELECT
        SUM(CASE WHEN status = 'on_road' THEN 1 ELSE 0 END) AS busesOnRoad,
        SUM(CASE WHEN gps_status != 'live' THEN 1 ELSE 0 END) AS gpsIssues
       FROM vehicles WHERE school_id = ?`,
      [schoolId]
    );

    const [requestStats] = await this.db.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS pendingRequests FROM transport_requests WHERE school_id = ? AND status = 'pending'`,
      [schoolId]
    );

    const [incidentStats] = await this.db.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS openIncidents FROM incidents WHERE school_id = ? AND status = 'open'`,
      [schoolId]
    );

    const fleet = await this.db.query<RowDataPacket[]>(
      `SELECT v.id, v.bus_code AS busCode, v.registration_number AS registrationNumber,
              v.status, v.gps_status AS gpsStatus,
              r.code AS routeCode, r.name AS routeName,
              t.status AS tripStatus, t.delay_minutes AS delayMinutes, t.next_stop_name AS nextStopName,
              drv.full_name AS driverName, drv.phone AS driverPhone,
              att.full_name AS attendantName, att.phone AS attendantPhone,
              (SELECT COUNT(*) FROM students s WHERE COALESCE(s.vehicle_id, r.vehicle_id) = v.id) AS studentCount
       FROM vehicles v
       LEFT JOIN routes r ON r.vehicle_id = v.id
       LEFT JOIN trips t ON t.id = (
         SELECT t2.id FROM trips t2 WHERE t2.vehicle_id = v.id ORDER BY t2.id DESC LIMIT 1
       )
       LEFT JOIN users drv ON drv.id = t.driver_id
       LEFT JOIN users att ON att.id = t.attendant_id
       WHERE v.school_id = ?
       ORDER BY v.bus_code ASC, v.id ASC`,
      [schoolId]
    );

    const incidents = await this.db.query<RowDataPacket[]>(
      `SELECT id, severity, bus_code AS busCode, title, status, created_at AS createdAt
       FROM incidents WHERE school_id = ? ORDER BY id DESC LIMIT 5`,
      [schoolId]
    );

    return {
      role: 'admin',
      metrics: {
        activeTrips: Number(tripStats?.activeTrips || 0),
        busesOnRoad: Number(vehicleStats?.busesOnRoad || 0),
        delayedTrips: Number(tripStats?.delayedTrips || 0),
        gpsDisconnected: Number(vehicleStats?.gpsIssues || 0),
        pendingRequests: Number(requestStats?.pendingRequests || 0),
        openIncidents: Number(incidentStats?.openIncidents || 0),
      },
      fleet,
      incidents,
    };
  }

  async getDriverHome(driverId: number) {
    const trips = await this.db.query<RowDataPacket[]>(
      `SELECT t.id, t.trip_type AS tripType, t.status, t.scheduled_start AS scheduledStart,
              t.next_stop_name AS nextStopName, t.delay_minutes AS delayMinutes,
              t.checklist_done AS checklistDone,
              r.id AS routeId, r.code AS routeCode, r.name AS routeName,
              v.bus_code AS busCode, v.registration_number AS registrationNumber,
              att.full_name AS attendantName, att.phone AS attendantPhone
       FROM trips t
       JOIN routes r ON r.id = t.route_id
       JOIN vehicles v ON v.id = t.vehicle_id
       LEFT JOIN users att ON att.id = t.attendant_id
       WHERE t.driver_id = ?
       ORDER BY FIELD(t.status, 'in_progress', 'delayed', 'scheduled', 'completed'), t.id ASC`,
      [driverId]
    );

    const activeTrip = trips[0] || null;
    let stops: RowDataPacket[] = [];
    let passengerCount = 0;

    if (activeTrip) {
      stops = await this.db.query<RowDataPacket[]>(
        'SELECT id, stop_order AS stopOrder, name, scheduled_time AS scheduledTime FROM route_stops WHERE route_id = ? ORDER BY stop_order ASC',
        [activeTrip.routeId]
      );

      const [countRow] = await this.db.query<RowDataPacket[]>(
        'SELECT COUNT(*) AS totalStudents FROM students WHERE route_id = ?',
        [activeTrip.routeId]
      );
      passengerCount = Number(countRow?.totalStudents || 0);
    }

    return {
      role: 'driver',
      activeTrip,
      passengerCount,
      stops,
      allTrips: trips,
    };
  }

  async getAttendantHome(attendantId: number) {
    const trips = await this.db.query<RowDataPacket[]>(
      `SELECT t.id, t.trip_type AS tripType, t.status, t.scheduled_start AS scheduledStart,
              t.next_stop_name AS nextStopName,
              r.id AS routeId, r.code AS routeCode, r.name AS routeName,
              v.bus_code AS busCode, v.registration_number AS registrationNumber,
              drv.full_name AS driverName, drv.phone AS driverPhone
       FROM trips t
       JOIN routes r ON r.id = t.route_id
       JOIN vehicles v ON v.id = t.vehicle_id
       LEFT JOIN users drv ON drv.id = t.driver_id
       WHERE t.attendant_id = ?
       ORDER BY FIELD(t.status, 'in_progress', 'delayed', 'scheduled', 'completed'), t.id ASC
       LIMIT 1`,
      [attendantId]
    );

    const assignedTrip = trips[0] || null;
    let students: RowDataPacket[] = [];
    let summary = { total: 0, boarded: 0, pending: 0, dropped: 0, absent: 0 };

    if (assignedTrip) {
      students = await this.db.query<RowDataPacket[]>(
        `SELECT s.id, s.full_name AS fullName, s.grade_section AS gradeSection,
                s.boarding_status AS boardingStatus, rs.name AS stopName, rs.scheduled_time AS stopTime
         FROM students s
         JOIN route_stops rs ON rs.id = s.pickup_stop_id
         WHERE s.route_id = ?
         ORDER BY rs.stop_order ASC, s.full_name ASC`,
        [assignedTrip.routeId]
      );

      summary = students.reduce(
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
    }

    return {
      role: 'attendant',
      assignedTrip,
      summary,
      students,
    };
  }

  async getParentHome(parentId: number, schoolId: number) {
    const [parentUser] = await this.db.query<RowDataPacket[]>(
      PARENT_HOME_QUERIES.PARENT_USER_CONTACT,
      [parentId]
    );
    const parentEmail = parentUser?.email || '';
    const parentPhone = parentUser?.phone || '';

    const childRows = await this.db.query<ParentChildRow[]>(
      PARENT_HOME_QUERIES.PARENT_CHILDREN_OVERVIEW,
      [...TRIP_PRIORITY_ORDER, schoolId, parentId, parentEmail, parentEmail, parentPhone, parentPhone]
    );

    const uniqueRouteIds = Array.from(new Set(childRows.map((c) => c.routeId)));
    const stopsByRouteId = new Map<number, RouteStopRecord[]>();

    await Promise.all(
      uniqueRouteIds.map(async (routeId) => {
        const stopRows = await this.db.query<RowDataPacket[]>(
          PARENT_HOME_QUERIES.ROUTE_STOPS_BY_ROUTE,
          [routeId]
        );
        stopsByRouteId.set(routeId, stopRows as RouteStopRecord[]);
      })
    );

    const children = childRows.map((row) => {
      const routeStops = stopsByRouteId.get(row.routeId) || [];
      const { stops, progressPercent } = buildParentRouteStops(
        routeStops,
        row.pickupStopId,
        row.nextStopName,
        row.tripStatus
      );

      return {
        id: row.id,
        fullName: row.fullName,
        gradeSection: row.gradeSection,
        boardingStatus: row.boardingStatus,
        etaMinutes: row.etaMinutes,
        pickupStopName: row.pickupStopName,
        pickupTime: row.pickupTime,
        routeId: row.routeId,
        routeCode: row.routeCode,
        routeName: row.routeName,
        busCode: row.busCode,
        registrationNumber: row.registrationNumber,
        gpsStatus: resolveGpsStatus(row.gpsStatus, row.lastGpsAt, row.gpsAgeSeconds),
        lastGpsAt: row.lastGpsAt,
        tripId: row.tripId,
        tripType: row.tripType,
        tripStatus: row.tripStatus,
        scheduledStart: row.scheduledStart,
        nextStopName: row.nextStopName,
        delayMinutes: row.delayMinutes,
        driverName: row.driverName,
        driverPhoneMasked: maskPhoneNumber(row.driverPhone),
        attendantName: row.attendantName,
        attendantPhoneMasked: maskPhoneNumber(row.attendantPhone),
        progressPercent,
        stops,
      };
    });

    const childBusCodes = new Set(
      children.map((c) => c.busCode).filter((b): b is string => Boolean(b))
    );

    const [rawAlerts, schoolRows] = await Promise.all([
      this.db.query<RowDataPacket[]>(
        `SELECT id, title, message, severity, bus_code AS busCode, created_at AS createdAt
         FROM alerts
         WHERE school_id = ? AND role_target IN (?, ?)
         ORDER BY id DESC
         LIMIT ?`,
        [
          schoolId,
          ALERT_TARGETS.PARENT,
          ALERT_TARGETS.ALL,
          PARENT_HOME_LIMITS.RECENT_ALERTS * 3,
        ]
      ),
      this.db.query<RowDataPacket[]>(PARENT_HOME_QUERIES.SCHOOL_EMERGENCY_PHONE, [schoolId]),
    ]);

    const alerts = rawAlerts
      .filter((a) => !a.busCode || childBusCodes.has(String(a.busCode)))
      .slice(0, PARENT_HOME_LIMITS.RECENT_ALERTS);

    return {
      role: USER_ROLES.PARENT,
      children,
      alerts,
      unreadAlertsCount: alerts.length,
      emergencyPhone: schoolRows[0]?.emergencyPhone || '',
    };
  }
}
