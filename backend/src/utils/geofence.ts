import { GPS_STATUSES, TRACKING_CONFIG } from '../constants/domain.constants';

export type GpsStatusValue = (typeof GPS_STATUSES)[keyof typeof GPS_STATUSES];

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Calculates distance in meters between two WGS84 coordinates using the Haversine formula.
 */
export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  return 2 * TRACKING_CONFIG.EARTH_RADIUS_METERS * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Estimates travel ETA in whole minutes from distance and vehicle speed.
 */
export function estimateEtaMinutes(distanceMeters: number, speedKmph: number): number {
  if (distanceMeters <= TRACKING_CONFIG.STOP_ARRIVAL_RADIUS_METERS) {
    return 0;
  }
  const effectiveSpeed = speedKmph > 5 ? speedKmph : TRACKING_CONFIG.DEFAULT_SPEED_KMPH;
  const metersPerMinute = (effectiveSpeed * 1000) / 60;
  return Math.max(1, Math.round(distanceMeters / metersPerMinute));
}

/**
 * Resolves effective GPS freshness status from persisted status and last ping timestamp.
 */
export function resolveGpsStatus(
  persistedStatus: string | null | undefined,
  lastGpsAt: string | Date | null | undefined,
  gpsAgeSeconds?: number | null
): GpsStatusValue {
  if (persistedStatus === GPS_STATUSES.OFFLINE) {
    return GPS_STATUSES.OFFLINE;
  }

  let ageSeconds: number | null =
    gpsAgeSeconds !== null && gpsAgeSeconds !== undefined && !Number.isNaN(Number(gpsAgeSeconds))
      ? Math.max(0, Number(gpsAgeSeconds))
      : null;

  if (ageSeconds === null) {
    if (!lastGpsAt) {
      return persistedStatus === GPS_STATUSES.STALE ? GPS_STATUSES.STALE : GPS_STATUSES.LIVE;
    }

    const parsedTime = new Date(lastGpsAt).getTime();
    if (Number.isNaN(parsedTime)) {
      return GPS_STATUSES.LIVE;
    }

    ageSeconds = Math.max(0, (Date.now() - parsedTime) / 1000);
  }

  if (ageSeconds >= TRACKING_CONFIG.OFFLINE_THRESHOLD_SECONDS) {
    return GPS_STATUSES.OFFLINE;
  }
  if (ageSeconds >= TRACKING_CONFIG.STALE_THRESHOLD_SECONDS || persistedStatus === GPS_STATUSES.STALE) {
    return GPS_STATUSES.STALE;
  }
  return GPS_STATUSES.LIVE;
}
