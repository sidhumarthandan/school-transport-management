import {
  AlertCategory,
  ConnectivityMode,
  GuardianScope,
  NotificationPreferences,
  TripDirection,
} from '../types/parent.types';

export const PARENT_DEFAULTS = {
  LANGUAGE: 'en' as const,
  GPS_STATUS: 'live' as ConnectivityMode,
  TRIP_STATUS: 'in_progress',
  GUARDIAN_SCOPE: 'Primary Guardian' as GuardianScope,
  EMPTY_LABEL: '--',
  UNASSIGNED_LABEL: 'Unassigned',
  DEFAULT_TIME_PLACEHOLDER: 'Today',
  OFFLINE_GPS_LABEL: 'No recent signal (offline)',
} as const;

export const BOARDING_STATUS_LABELS: Record<
  'pending' | 'boarded' | 'dropped' | 'absent',
  string
> = {
  boarded: 'Boarded at Stop',
  dropped: 'Dropped at School',
  absent: 'Marked Absent',
  pending: 'Awaiting Pickup',
};

export const TRIP_DIRECTION_LABELS: Record<string, TripDirection> = {
  morning_pickup: 'Morning Pickup',
  afternoon_drop: 'Afternoon Drop-off',
};

export const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
  approachingStop: true,
  boardingDropoff: true,
  delaysEmergencies: true,
  offlineMorningReminder: true,
};

export const ALERT_CATEGORY_RULES: { keywords: string[]; category: AlertCategory }[] = [
  { keywords: ['board'], category: 'boarding' },
  { keywords: ['delay'], category: 'delay' },
  { keywords: ['sos', 'emerg'], category: 'emergency' },
  { keywords: ['approach', 'away'], category: 'approaching' },
];

export const EMERGENCY_CONTACT_DEFAULTS = {
  NATIONAL_HELPLINE_NUMBER: '112',
  NATIONAL_HELPLINE_TITLE: 'National Emergency Helpline',
  NATIONAL_HELPLINE_SUBTITLE: 'Police, Ambulance & Fire emergency response',
  NATIONAL_HELPLINE_BADGE: 'Emergency',
  CONTROL_ROOM_TITLE: 'School Transport Control Room',
  CONTROL_ROOM_SUBTITLE: '24/7 dispatch & live route support',
  CONTROL_ROOM_BADGE: 'Primary Desk',
} as const;

export const TRACKING_WS_EVENTS = {
  SUBSCRIBE_CHILD_TRIP: 'subscribe_child_trip',
  UNSUBSCRIBE_CHILD_TRIP: 'unsubscribe_child_trip',
  SUBSCRIBED: 'subscribed',
  UNSUBSCRIBED: 'unsubscribed',
  BUS_LOCATION_UPDATE: 'bus:location_update',
  BUS_STOP_ARRIVED: 'bus:stop_arrived',
  TRIP_STATUS_CHANGED: 'trip:status_changed',
  ERROR: 'error',
} as const;

export const TRACKING_WS_CONFIG = {
  RECONNECT_DELAY_MS: 4000,
} as const;

export const LEAVE_FORM_CONFIG = {
  TRIPS_OPTIONS: ['Both', 'Morning Only', 'Afternoon Only'] as const,
  DATE_REGEX: /^\d{4}-\d{2}-\d{2}$/,
  REASON_MIN_LENGTH: 5,
  REASON_PLACEHOLDER: 'e.g. Family function / medical appointment',
  ERROR_DATE_FORMAT: 'Use YYYY-MM-DD format',
  ERROR_DATE_RANGE: 'End date must be on or after start date',
  ERROR_REASON_MIN: 'Please enter a brief reason (min 5 characters)',
} as const;

export const STOP_CHANGE_FORM_CONFIG = {
  TRIPS_OPTIONS: ['Both', 'Morning Only', 'Afternoon Only'] as const,
  DEFAULT_TRIP: 'Morning Only' as const,
  DATE_REGEX: /^\d{4}-\d{2}-\d{2}$/,
  TEMP_STOP_MIN_LENGTH: 3,
  TEMP_STOP_MAX_LENGTH: 200,
  RECEIVER_MIN_LENGTH: 3,
  RECEIVER_MAX_LENGTH: 200,
  REASON_MIN_LENGTH: 5,
  REASON_MAX_LENGTH: 500,
  TEMP_STOP_PLACEHOLDER: 'e.g. Shanthi Colony Gate',
  RECEIVER_PLACEHOLDER: 'e.g. Lakshmi Krishnan (+91 98400 11223)',
  REASON_PLACEHOLDER: 'e.g. Staying with grandparent for the day',
  ERROR_DATE_FORMAT: 'Use YYYY-MM-DD format',
  ERROR_TEMP_STOP_MIN: 'Enter a valid temporary pickup/drop stop (min 3 characters)',
  ERROR_RECEIVER_MIN: 'Enter authorized receiver name & phone (min 3 characters)',
  ERROR_REASON_MIN: 'Please enter a brief reason (min 5 characters)',
} as const;

export function getTodayLocalIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
