import { PHONE_MASK_CONFIG, STOP_PROGRESS_STATES, TRIP_STATUSES } from '../constants/domain.constants';

export interface RouteStopRecord {
  id: number;
  routeId: number;
  stopOrder: number;
  name: string;
  landmark?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  scheduledTime: string;
}

export interface EnrichedParentStop {
  id: number;
  order: number;
  name: string;
  landmark?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  scheduledTime: string;
  actualTime?: string;
  isYourStop: boolean;
  isSchool: boolean;
  state: (typeof STOP_PROGRESS_STATES)[keyof typeof STOP_PROGRESS_STATES];
}

/**
 * Masks a phone number while keeping configured prefix and suffix digits visible.
 */
export function maskPhoneNumber(phone: string | null | undefined): string | null {
  if (!phone) return null;

  const digits = phone.replace(/\D/g, '');
  if (digits.length < PHONE_MASK_CONFIG.MIN_DIGITS_TO_MASK) {
    return phone;
  }

  const start = digits.slice(0, PHONE_MASK_CONFIG.VISIBLE_START_DIGITS);
  const end = digits.slice(-PHONE_MASK_CONFIG.VISIBLE_END_DIGITS);
  const maskedCount = Math.max(
    1,
    digits.length - PHONE_MASK_CONFIG.VISIBLE_START_DIGITS - PHONE_MASK_CONFIG.VISIBLE_END_DIGITS
  );
  const maskedMiddle = PHONE_MASK_CONFIG.MASK_CHAR.repeat(maskedCount);

  return `${start}${maskedMiddle}${end}`;
}

function mapStopItem(
  stop: RouteStopRecord,
  index: number,
  totalStops: number,
  pickupStopId: number,
  state: (typeof STOP_PROGRESS_STATES)[keyof typeof STOP_PROGRESS_STATES]
): EnrichedParentStop {
  return {
    id: stop.id,
    order: stop.stopOrder,
    name: stop.name,
    ...(stop.landmark !== undefined ? { landmark: stop.landmark } : {}),
    ...(stop.latitude !== undefined
      ? { latitude: stop.latitude !== null ? Number(stop.latitude) : null }
      : {}),
    ...(stop.longitude !== undefined
      ? { longitude: stop.longitude !== null ? Number(stop.longitude) : null }
      : {}),
    scheduledTime: stop.scheduledTime,
    ...(state === STOP_PROGRESS_STATES.COMPLETED ? { actualTime: stop.scheduledTime } : {}),
    isYourStop: stop.id === pickupStopId,
    isSchool: index === totalStops - 1,
    state,
  };
}

/**
 * Derives stop completion states from the ordered route stops and active trip state.
 */
export function buildParentRouteStops(
  routeStops: RouteStopRecord[],
  pickupStopId: number,
  nextStopName: string | null,
  tripStatus: string | null
): { stops: EnrichedParentStop[]; progressPercent: number } {
  if (routeStops.length === 0) {
    return { stops: [], progressPercent: 0 };
  }

  if (tripStatus === TRIP_STATUSES.COMPLETED) {
    return {
      stops: routeStops.map((stop, index) =>
        mapStopItem(stop, index, routeStops.length, pickupStopId, STOP_PROGRESS_STATES.COMPLETED)
      ),
      progressPercent: 100,
    };
  }

  const currentIdx = nextStopName
    ? routeStops.findIndex((s) => s.name.toLowerCase() === nextStopName.toLowerCase())
    : -1;
  const effectiveCurrentIdx = currentIdx >= 0 ? currentIdx : 0;

  const stops = routeStops.map((stop, index) => {
    const state =
      index < effectiveCurrentIdx
        ? STOP_PROGRESS_STATES.COMPLETED
        : index === effectiveCurrentIdx
          ? STOP_PROGRESS_STATES.CURRENT
          : STOP_PROGRESS_STATES.UPCOMING;

    return mapStopItem(stop, index, routeStops.length, pickupStopId, state);
  });

  const progressPercent =
    routeStops.length <= 1
      ? 100
      : Math.round(((effectiveCurrentIdx + 0.5) / routeStops.length) * 100);

  return { stops, progressPercent };
}
