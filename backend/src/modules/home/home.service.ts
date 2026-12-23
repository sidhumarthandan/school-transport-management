import { Injectable } from '@nestjs/common';
import { RowDataPacket } from 'mysql2';
import { QUERY_LIMITS } from '../../common/constants/api.constants';
import {
  ACTIVE_TRIP_STATUSES,
  ALERT_TARGETS,
  BOARDING_STATUSES,
  GPS_STATUSES,
  INCIDENT_STATUSES,
  REQUEST_STATUSES,
  TRIP_PRIORITY_ORDER,
  TRIP_STATUSES,
  USER_ROLES,
  VEHICLE_STATUSES,
} from '../../common/constants/domain.constants';
import {
  buildParentRouteStops,
  maskPhoneNumber,
  RouteStopRecord,
} from '../../common/utils/formatters.util';
import { DatabaseService } from '../../database/database.service';
import { HOME_QUERIES } from './home.queries';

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

interface AttendantStudentRow extends RowDataPacket {
  id: number;
  fullName: string;
  gradeSection: string;
  boardingStatus: string;
  stopName: string;
  stopTime: string;
}

@Injectable()
export class HomeService {
  constructor(private readonly db: DatabaseService) {}

  async getAdminHome(schoolId: number) {
    const [tripRows, vehicleRows, requestRows, incidentCountRows, fleet, incidents] =
      await Promise.all([
        this.db.query<RowDataPacket[]>(HOME_QUERIES.ADMIN_TRIP_STATS, [
          ACTIVE_TRIP_STATUSES[0],
          ACTIVE_TRIP_STATUSES[1],
          TRIP_STATUSES.DELAYED,
          schoolId,
        ]),
        this.db.query<RowDataPacket[]>(HOME_QUERIES.ADMIN_VEHICLE_STATS, [
          VEHICLE_STATUSES.ON_ROAD,
          GPS_STATUSES.LIVE,
          schoolId,
        ]),
        this.db.query<RowDataPacket[]>(HOME_QUERIES.ADMIN_PENDING_REQUESTS_COUNT, [
          schoolId,
          REQUEST_STATUSES.PENDING,
        ]),
        this.db.query<RowDataPacket[]>(HOME_QUERIES.ADMIN_OPEN_INCIDENTS_COUNT, [
          schoolId,
          INCIDENT_STATUSES.OPEN,
        ]),
        this.db.query<RowDataPacket[]>(HOME_QUERIES.ADMIN_FLEET_LIST, [schoolId]),
        this.db.query<RowDataPacket[]>(HOME_QUERIES.ADMIN_RECENT_INCIDENTS, [
          schoolId,
          QUERY_LIMITS.RECENT_INCIDENTS,
        ]),
      ]);

    const tripStats = tripRows[0];
    const vehicleStats = vehicleRows[0];
    const requestStats = requestRows[0];
    const incidentStats = incidentCountRows[0];

    return {
      role: USER_ROLES.ADMIN,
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
    const trips = await this.db.query<RowDataPacket[]>(HOME_QUERIES.DRIVER_TRIPS, [
      driverId,
      ...TRIP_PRIORITY_ORDER,
    ]);

    const activeTrip = trips[0] || null;
    let stops: RowDataPacket[] = [];
    let passengerCount = 0;

    if (activeTrip) {
      const [stopRows, countRows] = await Promise.all([
        this.db.query<RowDataPacket[]>(HOME_QUERIES.ROUTE_STOPS_BY_ROUTE, [activeTrip.routeId]),
        this.db.query<RowDataPacket[]>(HOME_QUERIES.ROUTE_STUDENT_COUNT, [activeTrip.routeId]),
      ]);
      stops = stopRows;
      passengerCount = Number(countRows[0]?.totalStudents || 0);
    }

    return {
      role: USER_ROLES.DRIVER,
      activeTrip,
      passengerCount,
      stops,
      allTrips: trips,
    };
  }

  async getAttendantHome(attendantId: number) {
    const trips = await this.db.query<RowDataPacket[]>(HOME_QUERIES.ATTENDANT_ASSIGNED_TRIP, [
      attendantId,
      ...TRIP_PRIORITY_ORDER,
    ]);

    const assignedTrip = trips[0] || null;
    let students: AttendantStudentRow[] = [];
    let summary = { total: 0, boarded: 0, pending: 0, dropped: 0, absent: 0 };

    if (assignedTrip) {
      students = await this.db.query<AttendantStudentRow[]>(
        HOME_QUERIES.ATTENDANT_ROUTE_STUDENTS,
        [assignedTrip.routeId]
      );

      summary = students.reduce(
        (acc, st) => {
          acc.total += 1;
          if (st.boardingStatus === BOARDING_STATUSES.BOARDED) acc.boarded += 1;
          else if (st.boardingStatus === BOARDING_STATUSES.DROPPED) acc.dropped += 1;
          else if (st.boardingStatus === BOARDING_STATUSES.ABSENT) acc.absent += 1;
          else acc.pending += 1;
          return acc;
        },
        { total: 0, boarded: 0, pending: 0, dropped: 0, absent: 0 }
      );
    }

    return {
      role: USER_ROLES.ATTENDANT,
      assignedTrip,
      summary,
      students,
    };
  }

  async getParentHome(parentId: number, schoolId: number) {
    const childRows = await this.db.query<ParentChildRow[]>(
      HOME_QUERIES.PARENT_CHILDREN_OVERVIEW,
      [parentId]
    );

    const uniqueRouteIds = Array.from(new Set(childRows.map((c) => c.routeId)));
    const stopsByRouteId = new Map<number, RouteStopRecord[]>();

    await Promise.all(
      uniqueRouteIds.map(async (routeId) => {
        const stopRows = await this.db.query<RowDataPacket[]>(HOME_QUERIES.ROUTE_STOPS_BY_ROUTE, [
          routeId,
        ]);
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
        gpsStatus: row.gpsStatus,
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

    const [alerts, schoolRows] = await Promise.all([
      this.db.query<RowDataPacket[]>(HOME_QUERIES.PARENT_ALERTS, [
        schoolId,
        ALERT_TARGETS.PARENT,
        ALERT_TARGETS.ALL,
        QUERY_LIMITS.RECENT_ALERTS,
      ]),
      this.db.query<RowDataPacket[]>(HOME_QUERIES.SCHOOL_EMERGENCY_PHONE, [schoolId]),
    ]);

    return {
      role: USER_ROLES.PARENT,
      children,
      alerts,
      unreadAlertsCount: alerts.length,
      emergencyPhone: schoolRows[0]?.emergencyPhone || '',
    };
  }
}
