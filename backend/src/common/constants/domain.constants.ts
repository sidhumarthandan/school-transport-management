export const USER_ROLES = {
  ADMIN: 'admin',
  DRIVER: 'driver',
  ATTENDANT: 'attendant',
  PARENT: 'parent',
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

export const ALL_USER_ROLES: UserRole[] = [
  USER_ROLES.ADMIN,
  USER_ROLES.DRIVER,
  USER_ROLES.ATTENDANT,
  USER_ROLES.PARENT,
];

export const ALERT_TARGETS = {
  ...USER_ROLES,
  ALL: 'all',
} as const;

export const TRIP_STATUSES = {
  SCHEDULED: 'scheduled',
  IN_PROGRESS: 'in_progress',
  DELAYED: 'delayed',
  COMPLETED: 'completed',
} as const;

export const ACTIVE_TRIP_STATUSES = [
  TRIP_STATUSES.IN_PROGRESS,
  TRIP_STATUSES.DELAYED,
] as const;

export const TRIP_PRIORITY_ORDER = [
  TRIP_STATUSES.IN_PROGRESS,
  TRIP_STATUSES.DELAYED,
  TRIP_STATUSES.SCHEDULED,
  TRIP_STATUSES.COMPLETED,
] as const;

export const TRIP_DIRECTION_LABELS = {
  morning_pickup: 'Morning Pickup',
  afternoon_drop: 'Afternoon Drop-off',
} as const;

export const VEHICLE_STATUSES = {
  ON_ROAD: 'on_road',
  IDLE: 'idle',
  MAINTENANCE: 'maintenance',
} as const;

export const GPS_STATUSES = {
  LIVE: 'live',
  STALE: 'stale',
  OFFLINE: 'offline',
} as const;

export const BOARDING_STATUSES = {
  PENDING: 'pending',
  BOARDED: 'boarded',
  DROPPED: 'dropped',
  ABSENT: 'absent',
} as const;

export const REQUEST_STATUSES = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
} as const;

export const INCIDENT_STATUSES = {
  OPEN: 'open',
  RESOLVED: 'resolved',
} as const;

export const STOP_PROGRESS_STATES = {
  COMPLETED: 'completed',
  CURRENT: 'current',
  UPCOMING: 'upcoming',
} as const;

export const TRACKING_CONFIG = {
  STALE_THRESHOLD_SECONDS: 120,
  OFFLINE_THRESHOLD_SECONDS: 600,
  STOP_ARRIVAL_RADIUS_METERS: 180,
  DEFAULT_SPEED_KMPH: 25,
  EARTH_RADIUS_METERS: 6371000,
  WS_SYNC_INTERVAL_MS: 3000,
} as const;

export const WS_EVENTS = {
  SUBSCRIBE_CHILD_TRIP: 'subscribe_child_trip',
  UNSUBSCRIBE_CHILD_TRIP: 'unsubscribe_child_trip',
  SUBSCRIBED: 'subscribed',
  UNSUBSCRIBED: 'unsubscribed',
  BUS_LOCATION_UPDATE: 'bus:location_update',
  BUS_STOP_ARRIVED: 'bus:stop_arrived',
  TRIP_STATUS_CHANGED: 'trip:status_changed',
  ERROR: 'error',
} as const;

export const WS_CLOSE_CODES = {
  UNAUTHORIZED: 4001,
  FORBIDDEN: 4003,
} as const;

export const PHONE_MASK_CONFIG = {
  VISIBLE_START_DIGITS: 2,
  VISIBLE_END_DIGITS: 4,
  MASK_CHAR: '•',
  MIN_DIGITS_TO_MASK: 6,
} as const;

export const SECURITY_CONFIG = {
  DEFAULT_PORT: 4000,
  BCRYPT_SALT_ROUNDS: 10,
  RESET_CODE_MIN: 100000,
  RESET_CODE_MAX: 999999,
  RESET_CODE_LENGTH: 6,
  RESET_CODE_TTL_MINUTES: 15,
  DEFAULT_JWT_EXPIRES_IN: '7d',
  DEV_JWT_FALLBACK: 'school-transport-dev-jwt-secret-change-in-prod',
} as const;
