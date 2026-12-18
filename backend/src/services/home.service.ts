import { RowDataPacket } from 'mysql2';
import { PARENT_HOME_LIMITS } from '../constants/api.constants';
import { ALERT_TARGETS, USER_ROLES } from '../constants/domain.constants';
import { PARENT_HOME_QUERIES } from '../constants/homeQueries.constants';
import { pool } from '../db/pool';
import {
  buildParentRouteStops,
  maskPhoneNumber,
  RouteStopRecord,
} from '../utils/formatters';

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

/**
 * Fetches linked children with enriched route stops, crew info, alerts, and emergency contact for the Parent home dashboard.
 */
export async function getParentHomeData(parentId: number, schoolId: number) {
  const [childRows] = await pool.query<ParentChildRow[]>(
    PARENT_HOME_QUERIES.PARENT_CHILDREN_OVERVIEW,
    [parentId]
  );

  const uniqueRouteIds = Array.from(new Set(childRows.map((c) => c.routeId)));
  const stopsByRouteId = new Map<number, RouteStopRecord[]>();

  await Promise.all(
    uniqueRouteIds.map(async (routeId) => {
      const [stopRows] = await pool.query<RowDataPacket[]>(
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

  const [alerts] = await pool.query<RowDataPacket[]>(PARENT_HOME_QUERIES.PARENT_ALERTS, [
    schoolId,
    ALERT_TARGETS.PARENT,
    ALERT_TARGETS.ALL,
    PARENT_HOME_LIMITS.RECENT_ALERTS,
  ]);

  const [[school]] = await pool.query<RowDataPacket[]>(
    PARENT_HOME_QUERIES.SCHOOL_EMERGENCY_PHONE,
    [schoolId]
  );

  return {
    role: USER_ROLES.PARENT,
    children,
    alerts,
    unreadAlertsCount: alerts.length,
    emergencyPhone: school?.emergencyPhone || '',
  };
}
