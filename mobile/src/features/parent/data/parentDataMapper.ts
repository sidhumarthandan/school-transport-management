import {
  ALERT_CATEGORY_RULES,
  BOARDING_STATUS_LABELS,
  EMERGENCY_CONTACT_DEFAULTS,
  PARENT_DEFAULTS,
  TRIP_DIRECTION_LABELS,
} from '../constants/parentConstants';
import {
  AlertCategory,
  AttendanceHistoryItem,
  EmergencyContactItem,
  ParentAlertItem,
  ParentChildItem,
  RouteStopItem,
  StopProgressState,
  TransportRequestItem,
  TripEventItem,
} from '../types/parent.types';

export interface BackendParentStop {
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
  state: StopProgressState;
}

export interface BackendParentChild {
  id: number;
  fullName: string;
  gradeSection: string;
  boardingStatus: 'pending' | 'boarded' | 'dropped' | 'absent';
  etaMinutes: number;
  pickupStopName: string;
  pickupTime: string;
  routeId: number;
  routeCode: string;
  routeName: string;
  busCode: string | null;
  registrationNumber: string | null;
  gpsStatus: 'live' | 'stale' | 'offline' | null;
  lastGpsAt: string | null;
  tripId: number | null;
  tripType: string | null;
  tripStatus: string | null;
  scheduledStart: string | null;
  nextStopName: string | null;
  delayMinutes?: number | null;
  driverName: string | null;
  driverPhoneMasked: string | null;
  attendantName: string | null;
  attendantPhoneMasked: string | null;
  progressPercent?: number;
  stops?: BackendParentStop[];
}

export interface BackendApiSuccessEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface BackendParentPayload {
  children: BackendParentChild[];
  alerts: {
    id: number;
    title: string;
    message: string;
    severity: 'info' | 'warning' | 'critical';
    createdAt?: string;
  }[];
  unreadAlertsCount?: number;
  emergencyPhone: string;
}

export function formatGpsTimestamp(iso: string | null, gpsStatus: string | null): string {
  if (gpsStatus === 'offline') return PARENT_DEFAULTS.OFFLINE_GPS_LABEL;
  if (!iso) return PARENT_DEFAULTS.DEFAULT_TIME_PLACEHOLDER;

  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return PARENT_DEFAULTS.DEFAULT_TIME_PLACEHOLDER;

  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatAlertTime(iso?: string): string {
  if (!iso) return PARENT_DEFAULTS.DEFAULT_TIME_PLACEHOLDER;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return PARENT_DEFAULTS.DEFAULT_TIME_PLACEHOLDER;
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function mapBackendStops(
  childId: number,
  stops: BackendParentStop[]
): RouteStopItem[] {
  return stops.map((stop) => ({
    id: `${childId}-s${stop.id}`,
    order: stop.order,
    name: stop.name,
    landmark: stop.landmark || undefined,
    latitude: stop.latitude ?? null,
    longitude: stop.longitude ?? null,
    scheduledTime: stop.scheduledTime,
    actualTime: stop.actualTime || (stop.state === 'completed' ? stop.scheduledTime : undefined),
    isYourStop: stop.isYourStop,
    isSchool: stop.isSchool,
    state: stop.state,
  }));
}

function mapRouteStops(row: BackendParentChild): RouteStopItem[] {
  if (!row.stops || row.stops.length === 0) {
    return [
      {
        id: `${row.id}-stop`,
        order: 1,
        name: row.pickupStopName,
        scheduledTime: row.pickupTime || PARENT_DEFAULTS.EMPTY_LABEL,
        isYourStop: true,
        state: row.boardingStatus === 'boarded' || row.boardingStatus === 'dropped' ? 'completed' : 'current',
      },
    ];
  }

  return mapBackendStops(row.id, row.stops);
}

function buildTripEvents(row: BackendParentChild, stops: RouteStopItem[]): TripEventItem[] {
  const events: TripEventItem[] = [];
  const busLabel = row.busCode || PARENT_DEFAULTS.UNASSIGNED_LABEL;

  if (row.scheduledStart) {
    events.push({
      id: `${row.id}-start`,
      time: row.scheduledStart,
      title: 'Trip Scheduled',
      description: `${busLabel} assigned on Route ${row.routeCode}.`,
      tone: 'info',
    });
  }

  stops
    .filter((s) => s.state === 'completed')
    .forEach((stop) => {
      events.push({
        id: `${row.id}-${stop.id}`,
        time: stop.actualTime || stop.scheduledTime,
        title: `Cleared ${stop.name}`,
        description: `Stop ${stop.order} completed.`,
        tone: 'success',
      });
    });

  if (row.boardingStatus === 'boarded') {
    events.push({
      id: `${row.id}-boarded`,
      time: row.pickupTime || PARENT_DEFAULTS.DEFAULT_TIME_PLACEHOLDER,
      title: `${row.fullName.split(' ')[0]} Boarded`,
      description: `Verified boarding at ${row.pickupStopName}.`,
      tone: 'success',
    });
  } else if (row.nextStopName) {
    events.push({
      id: `${row.id}-next`,
      time: PARENT_DEFAULTS.DEFAULT_TIME_PLACEHOLDER,
      title: `Next Stop: ${row.nextStopName}`,
      description: `Estimated ${row.etaMinutes ?? 0} mins away from ${row.pickupStopName}.`,
      tone: 'warning',
    });
  }

  return events;
}

export function mapBackendChildren(
  rows: BackendParentChild[],
  schoolName: string
): ParentChildItem[] {
  return rows.map((row) => {
    const gpsStatus = row.gpsStatus ?? PARENT_DEFAULTS.GPS_STATUS;
    const stops = mapRouteStops(row);
    const schoolStop = stops.find((s) => s.isSchool);
    const tripDirection =
      (row.tripType && TRIP_DIRECTION_LABELS[row.tripType]) || TRIP_DIRECTION_LABELS.morning_pickup;

    return {
      id: row.id,
      fullName: row.fullName,
      gradeSection: row.gradeSection,
      schoolName,
      guardianScope: PARENT_DEFAULTS.GUARDIAN_SCOPE,
      boardingStatus: row.boardingStatus,
      latestAttendanceLabel:
        BOARDING_STATUS_LABELS[row.boardingStatus] || BOARDING_STATUS_LABELS.pending,
      latestAttendanceTime:
        row.boardingStatus === 'boarded' && row.pickupTime
          ? row.pickupTime
          : PARENT_DEFAULTS.DEFAULT_TIME_PLACEHOLDER,
      etaMinutes: row.etaMinutes ?? 0,
      pickupStopName: row.pickupStopName,
      pickupLandmark: PARENT_DEFAULTS.EMPTY_LABEL,
      morningPickupTime: row.pickupTime || PARENT_DEFAULTS.EMPTY_LABEL,
      afternoonDropTime: schoolStop?.scheduledTime || PARENT_DEFAULTS.EMPTY_LABEL,
      routeCode: row.routeCode,
      routeName: row.routeName,
      busCode: row.busCode || PARENT_DEFAULTS.UNASSIGNED_LABEL,
      registrationNumber: row.registrationNumber || PARENT_DEFAULTS.EMPTY_LABEL,
      driverName: row.driverName || PARENT_DEFAULTS.UNASSIGNED_LABEL,
      driverPhoneMasked: row.driverPhoneMasked || PARENT_DEFAULTS.EMPTY_LABEL,
      attendantName: row.attendantName || PARENT_DEFAULTS.UNASSIGNED_LABEL,
      attendantPhoneMasked: row.attendantPhoneMasked || PARENT_DEFAULTS.EMPTY_LABEL,
      gpsStatus,
      lastGpsAtLabel: formatGpsTimestamp(row.lastGpsAt, gpsStatus),
      tripId: row.tripId ?? null,
      tripDirection,
      tripStatus: row.tripStatus || PARENT_DEFAULTS.TRIP_STATUS,
      nextStopName: row.nextStopName || row.pickupStopName,
      delayMinutes: Number(row.delayMinutes || 0),
      progressPercent: row.progressPercent ?? 0,
      stops,
      tripEvents: buildTripEvents(row, stops),
    };
  });
}

function resolveAlertCategory(title: string, message: string): AlertCategory {
  const lower = `${title} ${message}`.toLowerCase();
  const matched = ALERT_CATEGORY_RULES.find((rule) =>
    rule.keywords.some((kw) => lower.includes(kw))
  );
  return matched ? matched.category : 'trip';
}

export function mapBackendAlerts(
  rows: BackendParentPayload['alerts'],
  children: ParentChildItem[]
): ParentAlertItem[] {
  const primaryChild = children[0];
  const childLabel = primaryChild?.fullName || PARENT_DEFAULTS.UNASSIGNED_LABEL;
  const busLabel = primaryChild?.busCode || PARENT_DEFAULTS.UNASSIGNED_LABEL;
  const tripLabel = primaryChild
    ? `${primaryChild.tripDirection} • ${primaryChild.routeCode}`
    : PARENT_DEFAULTS.EMPTY_LABEL;

  return rows.map((row, index) => ({
    id: `api-${row.id}`,
    category: resolveAlertCategory(row.title, row.message),
    severity: row.severity || 'info',
    title: row.title,
    message: row.message,
    childName: childLabel,
    busCode: busLabel,
    tripLabel,
    eventTime: formatAlertTime(row.createdAt),
    unread: index === 0,
  }));
}

export function buildInitialAttendance(children: ParentChildItem[]): AttendanceHistoryItem[] {
  return children.map((child) => ({
    id: `att-${child.id}-today`,
    childId: child.id,
    dateLabel: PARENT_DEFAULTS.DEFAULT_TIME_PLACEHOLDER,
    busCode: child.busCode,
    direction: child.tripDirection,
    stopName: child.pickupStopName,
    boardingStatus:
      child.boardingStatus === 'boarded' || child.boardingStatus === 'dropped'
        ? 'Boarded'
        : child.boardingStatus === 'absent'
          ? 'Absent'
          : 'Pending',
    boardingTime:
      child.boardingStatus === 'boarded' || child.boardingStatus === 'dropped'
        ? child.morningPickupTime
        : PARENT_DEFAULTS.EMPTY_LABEL,
    deboardingStatus: child.boardingStatus === 'dropped' ? 'Dropped' : 'Pending',
    deboardingTime:
      child.boardingStatus === 'dropped' ? child.afternoonDropTime : PARENT_DEFAULTS.EMPTY_LABEL,
  }));
}

export function buildInitialRequests(_children: ParentChildItem[]): TransportRequestItem[] {
  return [];
}

export function buildEmergencyContacts(
  schoolEmergencyPhone: string,
  primaryChild?: ParentChildItem
): EmergencyContactItem[] {
  const contacts: EmergencyContactItem[] = [];

  if (schoolEmergencyPhone) {
    contacts.push({
      id: 'ec-control-room',
      title: EMERGENCY_CONTACT_DEFAULTS.CONTROL_ROOM_TITLE,
      subtitle: EMERGENCY_CONTACT_DEFAULTS.CONTROL_ROOM_SUBTITLE,
      phone: schoolEmergencyPhone.replace(/[^+\d]/g, ''),
      displayPhone: schoolEmergencyPhone,
      badge: EMERGENCY_CONTACT_DEFAULTS.CONTROL_ROOM_BADGE,
      priority: 'primary',
    });
  }

  if (primaryChild && primaryChild.attendantName !== PARENT_DEFAULTS.UNASSIGNED_LABEL) {
    contacts.push({
      id: 'ec-crew-info',
      title: `${primaryChild.routeCode} Attendant`,
      subtitle: `${primaryChild.attendantName} (${primaryChild.busCode})`,
      phone: schoolEmergencyPhone ? schoolEmergencyPhone.replace(/[^+\d]/g, '') : EMERGENCY_CONTACT_DEFAULTS.NATIONAL_HELPLINE_NUMBER,
      displayPhone: primaryChild.attendantPhoneMasked,
      badge: 'Route Crew',
      priority: 'secondary',
    });
  }

  contacts.push({
    id: 'ec-national-sos',
    title: EMERGENCY_CONTACT_DEFAULTS.NATIONAL_HELPLINE_TITLE,
    subtitle: EMERGENCY_CONTACT_DEFAULTS.NATIONAL_HELPLINE_SUBTITLE,
    phone: EMERGENCY_CONTACT_DEFAULTS.NATIONAL_HELPLINE_NUMBER,
    displayPhone: EMERGENCY_CONTACT_DEFAULTS.NATIONAL_HELPLINE_NUMBER,
    badge: EMERGENCY_CONTACT_DEFAULTS.NATIONAL_HELPLINE_BADGE,
    priority: 'critical',
  });

  return contacts;
}
