export type StopChangeStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type StopChangeFilterStatus = 'all' | 'pending' | 'approved' | 'rejected' | 'cancelled';
export type StopChangeReviewDecision = 'approved' | 'rejected';

export interface AdminStopChangeItem {
  id: number;
  childId: number;
  childName: string;
  gradeSection: string;
  currentStopName: string | null;
  routeCode: string | null;
  type: 'pickup_change';
  tripsAffected: string;
  temporaryStop: string;
  authorizedReceiver: string;
  status: StopChangeStatus;
  effectiveDate: string;
  dateLabel: string;
  reason: string;
  adminRemarks: string | null;
  reviewedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  parentName?: string;
  parentPhone?: string;
}

export const STOP_CHANGE_API_ENDPOINTS = {
  LIST: '/api/admin/stop-change-requests',
  REVIEW: (requestId: number) => `/api/admin/stop-change-requests/${requestId}/review`,
} as const;

export const STOP_CHANGE_FILTER_OPTIONS: ReadonlyArray<{
  key: StopChangeFilterStatus;
  label: string;
}> = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'cancelled', label: 'Cancelled' },
];
