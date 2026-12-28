export const COMMON_API_MESSAGES = {
  INTERNAL_SERVER_ERROR: 'Internal server error',
  REQUEST_FAILED: 'Request failed',
} as const;

export const HOME_ROUTES = {
  BASE: 'api/home',
  ADMIN: 'admin',
  DRIVER: 'driver',
  ATTENDANT: 'attendant',
  PARENT: 'parent',
} as const;

export const PARENT_TRACKING_ROUTES = {
  BASE: 'api/parent',
  CHILD_TRACKING: 'children/:childId/tracking',
  CHILD_TRIP: 'children/:childId/trip',
} as const;

export const PARENT_CONSENT_ROUTES = {
  BASE: 'api/parent/consent',
  ACCEPT: 'accept',
  WITHDRAW: 'withdraw',
} as const;

export const PARENT_LEAVE_ROUTES = {
  BASE: 'api/parent/leave-requests',
  CANCEL: ':requestId/cancel',
} as const;

export const PARENT_STOP_CHANGE_ROUTES = {
  BASE: 'api/parent/stop-change-requests',
  CANCEL: ':requestId/cancel',
} as const;

export const ADMIN_STOP_CHANGE_ROUTES = {
  BASE: 'api/admin/stop-change-requests',
  REVIEW: ':requestId/review',
} as const;

export const PARENT_NOTIFICATIONS_ROUTES = {
  BASE: 'api/parent/notifications',
  ALERTS: 'alerts',
  ALERT_READ: 'alerts/:alertId/read',
  ALERTS_READ_ALL: 'alerts/read-all',
  PREFERENCES: 'preferences',
  DEVICE: 'device',
} as const;

export const ADMIN_ANNOUNCEMENTS_ROUTES = {
  BASE: 'api/admin/announcements',
  LOGS: 'logs',
} as const;

export const PARENT_ATTENDANCE_ROUTES = {
  BASE: 'api/parent/attendance',
} as const;

export const WS_ROUTES = {
  TRACKING: '/ws/tracking',
} as const;

export const PARENT_HOME_LIMITS = {
  RECENT_ALERTS: 10,
  ALERTS_PAGE: 50,
  ATTENDANCE_HISTORY: 40,
  TRIP_EVENTS: 20,
  LEAVE_REQUESTS: 50,
  STOP_CHANGE_REQUESTS: 50,
  ADMIN_ANNOUNCEMENTS: 30,
  ADMIN_NOTIFICATION_LOGS: 50,
} as const;

export const PARENT_API_MESSAGES = {
  PARENT_HOME_SUCCESS: 'Parent home data fetched successfully',
  CHILD_TRACKING_SUCCESS: 'Live bus tracking data fetched successfully',
  CHILD_TRIP_SUCCESS: 'Trip details fetched successfully',
  INVALID_CHILD_ID: 'Invalid childId parameter',
  INVALID_TRIP_ID: 'Invalid tripId query parameter',
  CHILD_NOT_FOUND: 'Authorized student record not found for this parent',
  TRIP_NOT_FOUND: 'Assigned trip not found for this student',
  WS_AUTH_REQUIRED: 'Authentication token is required for tracking socket',
  WS_FORBIDDEN: 'Only parent accounts can subscribe to child tracking',
  WS_PASSWORD_CHANGE_REQUIRED: 'First-time password change required before live tracking',
  WS_INVALID_MESSAGE: 'Invalid tracking socket message payload',
  WS_SUBSCRIBED: 'Subscribed to live bus tracking',
  WS_UNSUBSCRIBED: 'Unsubscribed from live bus tracking',
  CONSENT_FETCHED: 'Parental consent status fetched successfully',
  CONSENT_ACCEPTED: 'DPDP parental consent recorded successfully',
  CONSENT_WITHDRAWN: 'Parental consent has been withdrawn',
  CONSENT_INVALID: 'Please review and confirm live tracking consent to continue',
  INVALID_WITHDRAW_REQUEST: 'Invalid withdrawal request',
  LEAVE_LIST_SUCCESS: 'Leave requests fetched successfully',
  LEAVE_CREATE_SUCCESS: 'Leave notice submitted and confirmed',
  LEAVE_CANCEL_SUCCESS: 'Leave notice cancelled successfully',
  INVALID_REQUEST_ID: 'Invalid leave requestId parameter',
  LEAVE_NOT_FOUND: 'Leave request not found for this parent',
  LEAVE_ALREADY_PROCESSED: 'This leave notice has already been finalized or cancelled',
  INVALID_LEAVE_PAYLOAD: 'Invalid leave request details',
  INVALID_LEAVE_DATE_FORMAT: 'Use YYYY-MM-DD format',
  INVALID_CALENDAR_DATE: 'Invalid calendar date',
  INVALID_LEAVE_REASON: 'Reason must be at least 5 characters',
  INVALID_LEAVE_DATE_RANGE: 'End date must be on or after start date',
  LEAVE_OVERLAP_EXISTS: 'An active leave request already exists for the selected dates',
  STOP_CHANGE_LIST_SUCCESS: 'Stop change requests fetched successfully',
  STOP_CHANGE_CREATE_SUCCESS: 'Stop change request submitted for school admin review',
  STOP_CHANGE_CANCEL_SUCCESS: 'Stop change request cancelled successfully',
  ADMIN_STOP_CHANGE_LIST_SUCCESS: 'School stop change requests fetched successfully',
  ADMIN_STOP_CHANGE_REVIEW_SUCCESS: 'Stop change request updated successfully',
  INVALID_STOP_CHANGE_PAYLOAD: 'Invalid stop change request details',
  INVALID_TEMP_STOP: 'Temporary stop must be at least 3 characters',
  INVALID_RECEIVER: 'Authorized receiver name and phone are required',
  STOP_CHANGE_NOT_FOUND: 'Stop change request not found',
  STOP_CHANGE_ALREADY_PROCESSED: 'Only pending stop change requests can be modified',
  STOP_CHANGE_OVERLAP_EXISTS: 'An active stop change request already exists for this date',
  INVALID_REVIEW_DECISION: 'Decision must be approved or rejected',
  ALERTS_LIST_SUCCESS: 'Parent alerts fetched successfully',
  ALERT_MARKED_READ: 'Alert marked as read',
  ALERTS_ALL_MARKED_READ: 'All alerts marked as read',
  ALERT_NOT_FOUND: 'Alert not found for this parent',
  INVALID_ALERT_ID: 'Invalid alertId parameter',
  NOTIFICATION_PREFS_FETCHED: 'Notification preferences fetched successfully',
  NOTIFICATION_PREFS_UPDATED: 'Notification preferences updated successfully',
  INVALID_NOTIFICATION_PREFS: 'Invalid notification preferences payload',
  DEVICE_REGISTERED: 'Push notification device registered successfully',
  DEVICE_UNREGISTERED: 'Push notification device removed successfully',
  INVALID_DEVICE_PAYLOAD: 'Invalid device token registration payload',
  ADMIN_ANNOUNCEMENT_SENT: 'Announcement published to parents successfully',
  INVALID_ANNOUNCEMENT_PAYLOAD: 'Invalid announcement details',
  ATTENDANCE_LIST_SUCCESS: 'Attendance history fetched successfully',
  INVALID_ATTENDANCE_QUERY: 'Invalid attendance filter parameters',
} as const;
