export const API_ROUTES = {
  HEALTH: 'health',
  AUTH: 'api/auth',
  HOME: 'api/home',
  PARENT: 'api/parent',
} as const;

export const AUTH_ROUTES = {
  LOGIN: 'login',
  FORGOT_PASSWORD: 'forgot-password',
  RESET_PASSWORD: 'reset-password',
  ME: 'me',
  SWITCH_ROLE: 'switch-role',
} as const;

export const HOME_ROUTES = {
  ADMIN: 'admin',
  DRIVER: 'driver',
  ATTENDANT: 'attendant',
  PARENT: 'parent',
} as const;

export const PARENT_ROUTES = {
  CHILD_TRACKING: 'children/:childId/tracking',
  CHILD_TRIP: 'children/:childId/trip',
} as const;

export const WS_ROUTES = {
  TRACKING: '/ws/tracking',
} as const;

export const QUERY_LIMITS = {
  RECENT_INCIDENTS: 5,
  RECENT_ALERTS: 5,
  TRIP_EVENTS: 20,
} as const;

export const API_MESSAGES = {
  DEFAULT_SUCCESS: 'Request completed successfully',
  INTERNAL_ERROR: 'Internal server error',
  HEALTH_OK: 'ok',
  HEALTH_ERROR: 'error',
  DB_CONNECTED: 'connected',
  DB_DISCONNECTED: 'disconnected',

  AUTH_REQUIRED: 'Authentication required',
  INVALID_TOKEN: 'Invalid or expired session token',
  INVALID_CREDENTIALS: 'Invalid email/phone or password',
  NO_ROLES_ASSIGNED: 'No authorized role assigned to this account',
  FORGOT_PASSWORD_SENT:
    'If an account matches that email or phone, a 6-digit reset code has been generated.',
  INVALID_RESET_ACCOUNT: 'Invalid reset code or account',
  RESET_CODE_EXPIRED: 'Reset code is invalid or expired',
  PASSWORD_RESET_SUCCESS: 'Password has been reset successfully. You can now log in.',
  USER_UNAVAILABLE: 'User account unavailable',
  INVALID_ROLE: 'Invalid role selected',
  ROLE_NOT_AUTHORIZED: 'You are not authorized for this role',
  ROLE_ACCESS_DENIED: (role: string): string => `Access denied: ${role} role required`,

  ADMIN_HOME_FAILED: 'Failed to load admin overview',
  DRIVER_HOME_FAILED: 'Failed to load driver home',
  ATTENDANT_HOME_FAILED: 'Failed to load attendant home',
  PARENT_HOME_SUCCESS: 'Parent home data fetched successfully',
  PARENT_HOME_FAILED: 'Failed to load parent home',

  CHILD_TRACKING_SUCCESS: 'Live bus tracking data fetched successfully',
  CHILD_TRIP_SUCCESS: 'Trip details fetched successfully',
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
