export const API_ENDPOINTS = {
  HOME: {
    PARENT: '/api/home/parent',
    ATTENDANT: '/api/home/attendant',
  },
  ATTENDANT: {
    DASHBOARD: '/api/transport/attendant/dashboard',
    REQUESTS: '/api/transport/attendant/requests',
    STUDENT_ATTENDANCE: (studentId: number) =>
      `/api/transport/attendant/students/${studentId}/attendance`,
    BULK_ATTENDANCE: '/api/transport/attendant/attendance/bulk',
    SOS: '/api/transport/sos',
    SOS_RESOLVE: (incidentId: number) => `/api/transport/sos/${incidentId}/resolve`,
  },
  PARENT: {
    CHILD_TRACKING: (childId: number) => `/api/parent/children/${childId}/tracking`,
    CHILD_TRIP: (childId: number) => `/api/parent/children/${childId}/trip`,
    CONSENT: '/api/parent/consent',
    CONSENT_ACCEPT: '/api/parent/consent/accept',
    CONSENT_WITHDRAW: '/api/parent/consent/withdraw',
    LEAVE_REQUESTS: '/api/parent/leave-requests',
    LEAVE_REQUEST_CANCEL: (requestId: number) =>
      `/api/parent/leave-requests/${requestId}/cancel`,
    STOP_CHANGE_REQUESTS: '/api/parent/stop-change-requests',
    STOP_CHANGE_REQUEST_CANCEL: (requestId: number) =>
      `/api/parent/stop-change-requests/${requestId}/cancel`,
  },
} as const;

export const WS_ENDPOINTS = {
  TRACKING: '/ws/tracking',
} as const;
