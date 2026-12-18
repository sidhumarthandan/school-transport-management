import { RowDataPacket } from 'mysql2';
import {
  HTTP_STATUS,
  PARENT_API_MESSAGES,
  PARENT_HOME_LIMITS,
} from '../constants/api.constants';
import {
  GPS_STATUSES,
  STOP_PROGRESS_STATES,
  TRACKING_CONFIG,
  TRIP_DIRECTION_LABELS,
} from '../constants/domain.constants';
import { TRACKING_QUERIES } from '../constants/trackingQueries.constants';
import { pool } from '../db/pool';
import { AppError } from '../utils/appError';
import {
  buildParentRouteStops,
  maskPhoneNumber,
  RouteStopRecord,
} from '../utils/formatters';
import {
  calculateDistanceMeters,
  estimateEtaMinutes,
  resolveGpsStatus,
} from '../utils/geofence';

interface TrackingSnapshotRow extends RowDataPacket {
  childId: number;
  routeId: number;
  pickupStopId: number;
  etaMinutes: number;
  tripId: number | null;
  tripStatus: string | null;
  nextStopName: string | null;
  delayMinutes: number | null;
  vehicleId: number | null;
  busCode: string | null;
  registrationNumber: string | null;
  gpsStatus: string | null;
  latitude: number | string | null;
  longitude: number | string | null;
  speedKmph: number | string | null;
  heading: number | string | null;
  lastGpsAt: string | null;
}

interface TripDetailRow extends RowDataPacket {
  tripId: number;
  tripType: keyof typeof TRIP_DIRECTION_LABELS;
  tripStatus: string;
  scheduledStart: string;
  nextStopName: string;
  delayMinutes: number;
  routeId: number;
  routeCode: string;
  routeName: string;
  busCode: string;
  registrationNumber: string;
  driverName: string | null;
  driverPhone: string | null;
  attendantName: string | null;
  attendantPhone: string | null;
}

export interface BusLocationUpdateInput {
  tripId: number;
  latitude: number;
  longitude: number;
  speedKmph?: number;
  heading?: number;
}

export interface TrackingBroadcastPayload {
  tripId: number;
  routeId: number;
  locationUpdate: {
    tripId: number;
    latitude: number;
    longitude: number;
    speedKmph: number;
    heading: number;
    etaMinutes: number;
    progressPercent: number;
    gpsStatus: string;
    timestamp: string;
  };
  stopArrived?: {
    tripId: number;
    stopId: number;
    stopName: string;
    actualTime: string;
    nextStopId: number | null;
    nextStopName: string | null;
  };
}

/**
 * Verifies that a parent user owns the requested child inside the same school and returns the active tripId.
 */
export async function verifyParentChildAccess(
  parentId: number,
  schoolId: number,
  childId: number
): Promise<{ childId: number; routeId: number; tripId: number | null }> {
  const [rows] = await pool.query<TrackingSnapshotRow[]>(
    TRACKING_QUERIES.CHILD_TRACKING_SNAPSHOT,
    [childId, parentId, schoolId]
  );

  const row = rows[0];
  if (!row) {
    throw new AppError(PARENT_API_MESSAGES.CHILD_NOT_FOUND, HTTP_STATUS.NOT_FOUND);
  }

  return {
    childId: row.childId,
    routeId: row.routeId,
    tripId: row.tripId,
  };
}

/**
 * Returns live bus coordinates, GPS freshness, dynamic ETA, and ordered stops for the Track Bus screen.
 */
export async function getChildTrackingData(
  parentId: number,
  schoolId: number,
  childId: number
) {
  const [rows] = await pool.query<TrackingSnapshotRow[]>(
    TRACKING_QUERIES.CHILD_TRACKING_SNAPSHOT,
    [childId, parentId, schoolId]
  );

  const snapshot = rows[0];
  if (!snapshot) {
    throw new AppError(PARENT_API_MESSAGES.CHILD_NOT_FOUND, HTTP_STATUS.NOT_FOUND);
  }

  const [stopRows] = await pool.query<RowDataPacket[]>(
    TRACKING_QUERIES.ROUTE_STOPS_WITH_COORDS,
    [snapshot.routeId]
  );
  const routeStops = stopRows as RouteStopRecord[];

  const { stops, progressPercent } = buildParentRouteStops(
    routeStops,
    snapshot.pickupStopId,
    snapshot.nextStopName,
    snapshot.tripStatus
  );

  const currentStop = stops.find((s) => s.state === STOP_PROGRESS_STATES.CURRENT) || null;
  const yourStop = stops.find((s) => s.isYourStop) || null;
  const lat = snapshot.latitude !== null ? Number(snapshot.latitude) : null;
  const lng = snapshot.longitude !== null ? Number(snapshot.longitude) : null;
  const speedKmph = snapshot.speedKmph !== null ? Number(snapshot.speedKmph) : 0;
  const heading = snapshot.heading !== null ? Number(snapshot.heading) : 0;

  let etaMinutes = snapshot.etaMinutes ?? 0;
  if (
    lat !== null &&
    lng !== null &&
    yourStop?.latitude !== null &&
    yourStop?.latitude !== undefined &&
    yourStop?.longitude !== null &&
    yourStop?.longitude !== undefined
  ) {
    const distance = calculateDistanceMeters(lat, lng, yourStop.latitude, yourStop.longitude);
    etaMinutes = estimateEtaMinutes(distance, speedKmph);
  }

  return {
    childId: snapshot.childId,
    tripId: snapshot.tripId,
    busCode: snapshot.busCode,
    registrationNumber: snapshot.registrationNumber,
    gpsStatus: resolveGpsStatus(snapshot.gpsStatus, snapshot.lastGpsAt),
    lastGpsAt: snapshot.lastGpsAt,
    busLocation:
      lat !== null && lng !== null
        ? { latitude: lat, longitude: lng, speedKmph, heading }
        : null,
    etaMinutes,
    delayMinutes: Number(snapshot.delayMinutes || 0),
    progressPercent,
    nextStopId: currentStop?.id ?? null,
    nextStopName: snapshot.nextStopName ?? currentStop?.name ?? null,
    stops,
  };
}

/**
 * Returns full active/requested trip details, masked crew contacts, stop progress, and trip events.
 */
export async function getChildTripData(
  parentId: number,
  schoolId: number,
  childId: number,
  tripId?: number
) {
  const [ownershipRows] = await pool.query<RowDataPacket[]>(
    TRACKING_QUERIES.VERIFY_CHILD_OWNERSHIP,
    [childId, parentId, schoolId]
  );
  const ownership = ownershipRows[0];
  if (!ownership) {
    throw new AppError(PARENT_API_MESSAGES.CHILD_NOT_FOUND, HTTP_STATUS.NOT_FOUND);
  }

  const tripFilter = tripId ?? null;
  const [tripRows] = await pool.query<TripDetailRow[]>(TRACKING_QUERIES.CHILD_TRIP_DETAILS, [
    childId,
    parentId,
    schoolId,
    tripFilter,
    tripFilter,
  ]);
  const trip = tripRows[0];
  if (!trip) {
    throw new AppError(PARENT_API_MESSAGES.TRIP_NOT_FOUND, HTTP_STATUS.NOT_FOUND);
  }

  const [stopRows] = await pool.query<RowDataPacket[]>(
    TRACKING_QUERIES.ROUTE_STOPS_WITH_COORDS,
    [trip.routeId]
  );
  const { stops } = buildParentRouteStops(
    stopRows as RouteStopRecord[],
    ownership.pickupStopId,
    trip.nextStopName,
    trip.tripStatus
  );

  const [eventRows] = await pool.query<RowDataPacket[]>(
    TRACKING_QUERIES.TRIP_EVENTS_BY_TRIP,
    [trip.tripId, PARENT_HOME_LIMITS.TRIP_EVENTS]
  );

  return {
    tripId: trip.tripId,
    tripDirection:
      TRIP_DIRECTION_LABELS[trip.tripType] || TRIP_DIRECTION_LABELS.morning_pickup,
    tripStatus: trip.tripStatus,
    scheduledStart: trip.scheduledStart,
    delayMinutes: Number(trip.delayMinutes || 0),
    routeCode: trip.routeCode,
    routeName: trip.routeName,
    busCode: trip.busCode,
    registrationNumber: trip.registrationNumber,
    driver: {
      name: trip.driverName,
      phoneMasked: maskPhoneNumber(trip.driverPhone),
    },
    attendant: {
      name: trip.attendantName,
      phoneMasked: maskPhoneNumber(trip.attendantPhone),
    },
    stops,
    tripEvents: eventRows,
  };
}

/**
 * Updates vehicle GPS coordinates, checks stop geofence arrival, and prepares WebSocket broadcast events.
 */
export async function processBusLocationUpdate(
  input: BusLocationUpdateInput
): Promise<TrackingBroadcastPayload | null> {
  const [tripRows] = await pool.query<RowDataPacket[]>(
    TRACKING_QUERIES.TRIP_WITH_VEHICLE_AND_STOPS,
    [input.tripId]
  );
  const trip = tripRows[0];
  if (!trip) return null;

  const speedKmph = input.speedKmph ?? TRACKING_CONFIG.DEFAULT_SPEED_KMPH;
  const heading = input.heading ?? 0;

  await pool.query(TRACKING_QUERIES.UPDATE_VEHICLE_GPS, [
    input.latitude,
    input.longitude,
    speedKmph,
    heading,
    GPS_STATUSES.LIVE,
    trip.vehicleId,
  ]);

  const [stopRows] = await pool.query<RowDataPacket[]>(
    TRACKING_QUERIES.ROUTE_STOPS_WITH_COORDS,
    [trip.routeId]
  );
  const stops = stopRows as RouteStopRecord[];

  let effectiveNextStopName: string | null = trip.nextStopName;
  let stopArrivedPayload: TrackingBroadcastPayload['stopArrived'];

  const currentIdx = stops.findIndex(
    (s) => s.name.toLowerCase() === String(trip.nextStopName || '').toLowerCase()
  );
  const activeStop = currentIdx >= 0 ? stops[currentIdx] : stops[0];

  if (
    activeStop &&
    activeStop.latitude !== null &&
    activeStop.latitude !== undefined &&
    activeStop.longitude !== null &&
    activeStop.longitude !== undefined
  ) {
    const distance = calculateDistanceMeters(
      input.latitude,
      input.longitude,
      Number(activeStop.latitude),
      Number(activeStop.longitude)
    );

    if (distance <= TRACKING_CONFIG.STOP_ARRIVAL_RADIUS_METERS) {
      const nextStop = currentIdx >= 0 ? stops[currentIdx + 1] : stops[1];
      const nextStopName = nextStop ? nextStop.name : activeStop.name;
      effectiveNextStopName = nextStopName;

      if (nextStop) {
        await pool.query(TRACKING_QUERIES.UPDATE_TRIP_NEXT_STOP, [nextStopName, trip.tripId || input.tripId]);
      }

      const nowLabel = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      await pool.query(TRACKING_QUERIES.INSERT_TRIP_EVENT, [
        input.tripId,
        nowLabel,
        `Arrived at ${activeStop.name}`,
        `${trip.busCode} reached ${activeStop.name}.`,
        'success',
      ]);

      stopArrivedPayload = {
        tripId: input.tripId,
        stopId: activeStop.id,
        stopName: activeStop.name,
        actualTime: nowLabel,
        nextStopId: nextStop?.id ?? null,
        nextStopName: nextStop?.name ?? null,
      };
    }
  }

  const { progressPercent } = buildParentRouteStops(
    stops,
    activeStop?.id ?? 0,
    effectiveNextStopName,
    trip.tripStatus
  );

  let etaMinutes = 0;
  if (
    activeStop &&
    activeStop.latitude !== null &&
    activeStop.latitude !== undefined &&
    activeStop.longitude !== null &&
    activeStop.longitude !== undefined
  ) {
    const distToActive = calculateDistanceMeters(
      input.latitude,
      input.longitude,
      Number(activeStop.latitude),
      Number(activeStop.longitude)
    );
    etaMinutes = estimateEtaMinutes(distToActive, speedKmph);
  }

  return {
    tripId: input.tripId,
    routeId: trip.routeId,
    locationUpdate: {
      tripId: input.tripId,
      latitude: input.latitude,
      longitude: input.longitude,
      speedKmph,
      heading,
      etaMinutes,
      progressPercent,
      gpsStatus: GPS_STATUSES.LIVE,
      timestamp: new Date().toISOString(),
    },
    ...(stopArrivedPayload ? { stopArrived: stopArrivedPayload } : {}),
  };
}
