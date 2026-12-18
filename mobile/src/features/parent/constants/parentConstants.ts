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
