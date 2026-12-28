import { Injectable, NotFoundException } from '@nestjs/common';
import { RowDataPacket } from 'mysql2';
import {
  getParentContact,
  verifyParentChildOwnership,
} from '../common/utils/parent-access.util';
import {
  PARENT_API_MESSAGES,
  PARENT_HOME_LIMITS,
} from '../constants/api.constants';
import {
  GPS_STATUSES,
  STOP_PROGRESS_STATES,
  TRACKING_CONFIG,
  TRIP_DIRECTION_LABELS,
  TRIP_PRIORITY_ORDER,
  TRIP_STATUSES,
} from '../constants/domain.constants';
import { TRACKING_QUERIES } from '../constants/trackingQueries.constants';
import { DatabaseService } from '../database/database.service';
import { NotificationsService } from '../notifications/notifications.service';
import { buildStopArrivedCopy } from '../notifications/notification-templates';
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
  gpsAgeSeconds: number | null;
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
    nextStopName: string | null;
    tripStatus: string | null;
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

export interface SimulationWaypoint {
  latitude: number;
  longitude: number;
  speedKmph: number;
  heading: number;
}

export interface SimulationPlan {
  tripId: number;
  busCode: string;
  routeName: string;
  studentCount: number;
  waypoints: SimulationWaypoint[];
}

@Injectable()
export class TrackingService {
  constructor(
    private readonly db: DatabaseService,
    private readonly notificationsService: NotificationsService
  ) {}

  async verifyParentChildAccess(
    parentId: number,
    schoolId: number,
    childId: number
  ): Promise<{ childId: number; routeId: number; tripId: number | null }> {
    const { email, phone } = await getParentContact(this.db, parentId);
    const rows = await this.db.query<TrackingSnapshotRow[]>(
      TRACKING_QUERIES.CHILD_TRACKING_SNAPSHOT,
      [childId, schoolId, parentId, email, email, phone, phone, ...TRIP_PRIORITY_ORDER]
    );

    const row = rows[0];
    if (!row) {
      throw new NotFoundException(PARENT_API_MESSAGES.CHILD_NOT_FOUND);
    }

    return {
      childId: row.childId,
      routeId: row.routeId,
      tripId: row.tripId,
    };
  }

  async getChildTrackingData(parentId: number, schoolId: number, childId: number) {
    const { email, phone } = await getParentContact(this.db, parentId);
    const rows = await this.db.query<TrackingSnapshotRow[]>(
      TRACKING_QUERIES.CHILD_TRACKING_SNAPSHOT,
      [childId, schoolId, parentId, email, email, phone, phone, ...TRIP_PRIORITY_ORDER]
    );

    const snapshot = rows[0];
    if (!snapshot) {
      throw new NotFoundException(PARENT_API_MESSAGES.CHILD_NOT_FOUND);
    }

    const stopRows = await this.db.query<RowDataPacket[]>(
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
      tripStatus: snapshot.tripStatus,
      busCode: snapshot.busCode,
      registrationNumber: snapshot.registrationNumber,
      gpsStatus: resolveGpsStatus(snapshot.gpsStatus, snapshot.lastGpsAt, snapshot.gpsAgeSeconds),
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

  async getChildTripData(
    parentId: number,
    schoolId: number,
    childId: number,
    tripId?: number
  ) {
    const {
      ownership,
      contact: { email, phone },
    } = await verifyParentChildOwnership(this.db, parentId, schoolId, childId);

    const tripFilter = tripId ?? null;
    const tripRows = await this.db.query<TripDetailRow[]>(
      TRACKING_QUERIES.CHILD_TRIP_DETAILS,
      [
        childId,
        schoolId,
        parentId,
        email,
        email,
        phone,
        phone,
        tripFilter,
        tripFilter,
        ...TRIP_PRIORITY_ORDER,
      ]
    );
    const trip = tripRows[0];
    if (!trip) {
      throw new NotFoundException(PARENT_API_MESSAGES.TRIP_NOT_FOUND);
    }

    const [stopRows, eventRows] = await Promise.all([
      this.db.query<RowDataPacket[]>(TRACKING_QUERIES.ROUTE_STOPS_WITH_COORDS, [trip.routeId]),
      this.db.query<RowDataPacket[]>(TRACKING_QUERIES.TRIP_EVENTS_BY_TRIP, [
        trip.tripId,
        PARENT_HOME_LIMITS.TRIP_EVENTS,
      ]),
    ]);

    const { stops } = buildParentRouteStops(
      stopRows as RouteStopRecord[],
      ownership.pickupStopId,
      trip.nextStopName,
      trip.tripStatus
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

  async findDefaultSimulationTripId(): Promise<number | null> {
    const rows = await this.db.query<RowDataPacket[]>(
      TRACKING_QUERIES.DEFAULT_SIMULATION_TRIP,
      [...TRIP_PRIORITY_ORDER]
    );
    return rows[0]?.id ? Number(rows[0].id) : null;
  }

  async resetTripToFirstStop(tripId: number): Promise<void> {
    const tripRows = await this.db.query<RowDataPacket[]>(
      TRACKING_QUERIES.TRIP_WITH_VEHICLE_AND_STOPS,
      [tripId]
    );
    const trip = tripRows[0];
    if (!trip) return;

    const stops = await this.db.query<RowDataPacket[]>(
      TRACKING_QUERIES.ROUTE_STOPS_WITH_COORDS,
      [trip.routeId]
    );
    if (stops[0]?.name) {
      await this.db.execute(TRACKING_QUERIES.UPDATE_TRIP_STATUS_AND_NEXT_STOP, [
        TRIP_STATUSES.IN_PROGRESS,
        stops[0].name,
        tripId,
      ]);
    }
  }

  async prepareTripSimulation(tripId: number): Promise<SimulationWaypoint[]> {
    const plan = await this.prepareTripSimulationPlan(tripId);
    return plan ? plan.waypoints : [];
  }

  async prepareTripSimulationPlan(tripId: number): Promise<SimulationPlan | null> {
    const tripRows = await this.db.query<RowDataPacket[]>(
      TRACKING_QUERIES.TRIP_WITH_VEHICLE_AND_STOPS,
      [tripId]
    );
    const trip = tripRows[0];
    if (!trip) return null;

    const stops = (await this.db.query<RowDataPacket[]>(
      TRACKING_QUERIES.ROUTE_STOPS_WITH_COORDS,
      [trip.routeId]
    )) as RouteStopRecord[];
    if (stops.length === 0) return null;

    await this.db.execute(TRACKING_QUERIES.UPDATE_TRIP_STATUS_AND_NEXT_STOP, [
      TRIP_STATUSES.IN_PROGRESS,
      stops[0].name,
      tripId,
    ]);

    const baseLat = 13.0853;
    const baseLng = 80.2016;
    const latStep = 0.0032;
    const lngStep = 0.0044;

    const stopCoords: { latitude: number; longitude: number }[] = [];
    for (let i = 0; i < stops.length; i += 1) {
      const stop = stops[i];
      const hasCoords =
        stop.latitude !== null &&
        stop.latitude !== undefined &&
        stop.longitude !== null &&
        stop.longitude !== undefined;

      const lat = hasCoords ? Number(stop.latitude) : Number((baseLat + i * latStep).toFixed(6));
      const lng = hasCoords ? Number(stop.longitude) : Number((baseLng + i * lngStep).toFixed(6));

      if (!hasCoords) {
        await this.db.execute(TRACKING_QUERIES.UPDATE_STOP_COORDINATES, [lat, lng, stop.id]);
      }
      stopCoords.push({ latitude: lat, longitude: lng });
    }

    const waypoints: SimulationWaypoint[] = [];
    const first = stopCoords[0];
    waypoints.push({
      latitude: Number((first.latitude - 0.0022).toFixed(6)),
      longitude: Number((first.longitude - 0.0028).toFixed(6)),
      speedKmph: 24,
      heading: 75,
    });

    for (let i = 0; i < stopCoords.length; i += 1) {
      const curr = stopCoords[i];
      if (i > 0) {
        const prev = stopCoords[i - 1];
        waypoints.push({
          latitude: Number(((prev.latitude + curr.latitude) / 2).toFixed(6)),
          longitude: Number(((prev.longitude + curr.longitude) / 2).toFixed(6)),
          speedKmph: 28,
          heading: 92,
        });
      }
      waypoints.push({
        latitude: curr.latitude,
        longitude: curr.longitude,
        speedKmph: i === stopCoords.length - 1 ? 14 : 20,
        heading: 95,
      });
    }

    return {
      tripId,
      busCode: String(trip.busCode || ''),
      routeName: String(trip.routeName || ''),
      studentCount: Number(trip.studentCount || 0),
      waypoints,
    };
  }

  async processBusLocationUpdate(
    input: BusLocationUpdateInput
  ): Promise<TrackingBroadcastPayload | null> {
    const tripRows = await this.db.query<RowDataPacket[]>(
      TRACKING_QUERIES.TRIP_WITH_VEHICLE_AND_STOPS,
      [input.tripId]
    );
    const trip = tripRows[0];
    if (!trip) return null;

    const speedKmph = input.speedKmph ?? TRACKING_CONFIG.DEFAULT_SPEED_KMPH;
    const heading = input.heading ?? 0;

    await this.db.execute(TRACKING_QUERIES.UPDATE_VEHICLE_GPS, [
      input.latitude,
      input.longitude,
      speedKmph,
      heading,
      GPS_STATUSES.LIVE,
      trip.vehicleId,
    ]);

    const stopRows = await this.db.query<RowDataPacket[]>(
      TRACKING_QUERIES.ROUTE_STOPS_WITH_COORDS,
      [trip.routeId]
    );
    const stops = stopRows as RouteStopRecord[];

    let effectiveNextStopName: string | null = trip.nextStopName;
    let effectiveTripStatus: string = trip.tripStatus;
    let stopArrivedPayload: TrackingBroadcastPayload['stopArrived'];

    const currentIdx = stops.findIndex(
      (s) => s.name.toLowerCase() === String(trip.nextStopName || '').toLowerCase()
    );
    const activeStop = currentIdx >= 0 ? stops[currentIdx] : stops[0];

    if (
      trip.tripStatus !== TRIP_STATUSES.COMPLETED &&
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
        const nextStopName = nextStop ? nextStop.name : null;
        effectiveNextStopName = nextStopName;

        if (nextStop) {
          await this.db.execute(TRACKING_QUERIES.UPDATE_TRIP_NEXT_STOP, [
            nextStop.name,
            trip.tripId || input.tripId,
          ]);
        } else {
          effectiveTripStatus = TRIP_STATUSES.COMPLETED;
          await this.db.execute(TRACKING_QUERIES.UPDATE_TRIP_STATUS_AND_NEXT_STOP, [
            TRIP_STATUSES.COMPLETED,
            activeStop.name,
            trip.tripId || input.tripId,
          ]);
        }

        const nowLabel = new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        });
        await this.db.execute(TRACKING_QUERIES.INSERT_TRIP_EVENT, [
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
          nextStopName,
        };

        await this.notificationsService
          .dispatchStopArrivalToRouteParents({
            schoolId: Number(trip.schoolId),
            routeId: Number(trip.routeId),
            stopId: activeStop.id,
            tripId: input.tripId,
            stopName: activeStop.name,
            copy: buildStopArrivedCopy({
              busCode: String(trip.busCode || ''),
              stopName: activeStop.name,
              nextStopName,
            }),
          })
          .catch(() => {});
      }
    }

    const { progressPercent } = buildParentRouteStops(
      stops,
      activeStop?.id ?? 0,
      effectiveNextStopName,
      effectiveTripStatus
    );

    let etaMinutes = 0;
    if (
      effectiveTripStatus !== TRIP_STATUSES.COMPLETED &&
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
        nextStopName: effectiveNextStopName,
        tripStatus: effectiveTripStatus,
        gpsStatus: GPS_STATUSES.LIVE,
        timestamp: new Date().toISOString(),
      },
      ...(stopArrivedPayload ? { stopArrived: stopArrivedPayload } : {}),
    };
  }
}
