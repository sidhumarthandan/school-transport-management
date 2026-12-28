export const USER_ROLES = {
  PARENT: 'parent',
  ADMIN: 'admin',
} as const;

export const ALERT_TARGETS = {
  PARENT: 'parent',
  ALL: 'all',
} as const;

export const TRIP_STATUSES = {
  SCHEDULED: 'scheduled',
  IN_PROGRESS: 'in_progress',
  DELAYED: 'delayed',
  COMPLETED: 'completed',
} as const;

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

export const GPS_STATUSES = {
  LIVE: 'live',
  STALE: 'stale',
  OFFLINE: 'offline',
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

export const DPDP_CONSENT_CONFIG = {
  CURRENT_VERSION: '2025.1',
  AUDIT_LOG_LIMIT: 10,
  DEFAULT_WITHDRAW_REASON: 'Withdrawn by parent from Security & Consent Settings',
  STATUSES: {
    PENDING: 'pending',
    ACCEPTED: 'accepted',
    WITHDRAWN: 'withdrawn',
  },
  ACTIONS: {
    ACCEPTED: 'accepted',
    WITHDRAWN: 'withdrawn',
  },
} as const;

export const TRANSPORT_REQUEST_TYPES = {
  LEAVE: 'leave',
  PICKUP_CHANGE: 'pickup_change',
} as const;

export const TRANSPORT_REQUEST_STATUSES = {
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  CANCELLED: 'cancelled',
} as const;

export const TRIPS_AFFECTED_OPTIONS = [
  'Both',
  'Morning Only',
  'Afternoon Only',
] as const;

export const LEAVE_REQUEST_CONSTRAINTS = {
  REASON_MIN_LENGTH: 5,
  REASON_MAX_LENGTH: 255,
  DATE_FORMAT_REGEX: /^\d{4}-\d{2}-\d{2}$/,
} as const;

export const STOP_CHANGE_CONSTRAINTS = {
  TEMP_STOP_MIN_LENGTH: 3,
  TEMP_STOP_MAX_LENGTH: 160,
  RECEIVER_MIN_LENGTH: 4,
  RECEIVER_MAX_LENGTH: 160,
  REASON_MIN_LENGTH: 5,
  REASON_MAX_LENGTH: 255,
  REMARKS_MAX_LENGTH: 255,
  REVIEW_DECISIONS: [
    TRANSPORT_REQUEST_STATUSES.APPROVED,
    TRANSPORT_REQUEST_STATUSES.REJECTED,
  ] as const,
} as const;

export const NOTIFICATION_CATEGORIES = {
  APPROACHING: 'approaching',
  BOARDING: 'boarding',
  TRIP: 'trip',
  DELAY: 'delay',
  EMERGENCY: 'emergency',
} as const;

export const NOTIFICATION_SEVERITIES = {
  INFO: 'info',
  WARNING: 'warning',
  CRITICAL: 'critical',
} as const;

export const NOTIFICATION_CHANNELS = {
  PUSH: 'push',
  IN_APP: 'in_app',
} as const;

export const NOTIFICATION_PLATFORMS = ['android', 'ios', 'web'] as const;
export const SUPPORTED_LANGUAGES = ['en', 'ta'] as const;

export const NOTIFICATION_DELIVERY_STATUSES = {
  SENT: 'sent',
  FAILED: 'failed',
  SKIPPED_CONSENT: 'skipped_consent',
  SKIPPED_PREF: 'skipped_pref',
  SKIPPED_NO_TOKEN: 'skipped_no_token',
  SKIPPED_UNCONFIGURED: 'skipped_unconfigured',
} as const;

export const FCM_CONFIG = {
  OAUTH_TOKEN_URL: 'https://oauth2.googleapis.com/token',
  MESSAGING_SCOPE: 'https://www.googleapis.com/auth/firebase.messaging',
  MESSAGES_ENDPOINT: (projectId: string) =>
    `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`,
  DEFAULT_TTL_SECONDS: '600s',
  HIGH_PRIORITY_CHANNEL_ID: 'school_transport_urgent',
  DEFAULT_CHANNEL_ID: 'school_transport_alerts',
} as const;

export const ATTENDANCE_FILTER_DIRECTIONS = ['all', 'pickup', 'dropoff'] as const;

export const ATTENDANCE_TRIP_TYPES = {
  MORNING_PICKUP: 'morning_pickup',
  AFTERNOON_DROP: 'afternoon_drop',
} as const;
