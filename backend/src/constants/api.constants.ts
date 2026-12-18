export const HOME_SUBROUTES = {
  PARENT: '/parent',
} as const;

export const PARENT_TRACKING_ROUTES = {
  BASE: '/api/parent',
  CHILD_TRACKING: '/children/:childId/tracking',
  CHILD_TRIP: '/children/:childId/trip',
} as const;

export const WS_ROUTES = {
  TRACKING: '/ws/tracking',
} as const;

export const HTTP_STATUS = {
  OK: 200,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  INTERNAL_SERVER_ERROR: 500,
} as const;

export const PARENT_HOME_LIMITS = {
  RECENT_ALERTS: 5,
  TRIP_EVENTS: 20,
} as const;

export const PARENT_API_MESSAGES = {
  PARENT_HOME_SUCCESS: 'Parent home data fetched successfully',
  PARENT_HOME_FAILED: 'Failed to load parent home',
  CHILD_TRACKING_SUCCESS: 'Live bus tracking data fetched successfully',
  CHILD_TRACKING_FAILED: 'Failed to load live bus tracking',
  CHILD_TRIP_SUCCESS: 'Trip details fetched successfully',
  CHILD_TRIP_FAILED: 'Failed to load trip details',
  INVALID_CHILD_ID: 'Invalid childId parameter',
  INVALID_TRIP_ID: 'Invalid tripId query parameter',
  CHILD_NOT_FOUND: 'Authorized student record not found for this parent',
  TRIP_NOT_FOUND: 'Assigned trip not found for this student',
  WS_AUTH_REQUIRED: 'Authentication token is required for tracking socket',
  WS_FORBIDDEN: 'Only parent accounts can subscribe to child tracking',
  WS_INVALID_MESSAGE: 'Invalid tracking socket message payload',
  WS_SUBSCRIBED: 'Subscribed to live bus tracking',
  WS_UNSUBSCRIBED: 'Unsubscribed from live bus tracking',
} as const;
