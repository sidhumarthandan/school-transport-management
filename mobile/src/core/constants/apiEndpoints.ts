export const API_ENDPOINTS = {
  HOME: {
    PARENT: '/api/home/parent',
  },
  PARENT: {
    CHILD_TRACKING: (childId: number) => `/api/parent/children/${childId}/tracking`,
    CHILD_TRIP: (childId: number) => `/api/parent/children/${childId}/trip`,
  },
} as const;

export const WS_ENDPOINTS = {
  TRACKING: '/ws/tracking',
} as const;
