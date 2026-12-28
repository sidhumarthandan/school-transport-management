import { apiRequest } from '../../../core/api/apiClient';
import { ApiSuccessEnvelope, unwrapApiEnvelope } from '../../../core/api/unwrapApiEnvelope';
import { API_ENDPOINTS } from '../../../core/constants/apiEndpoints';
import { RequestStatus, TripsAffected } from '../types/parent.types';

export interface BackendLeaveRequestRecord {
  id: number;
  childId: number;
  childName: string;
  gradeSection: string;
  type: 'leave';
  tripsAffected: TripsAffected;
  status: RequestStatus;
  startDate: string;
  endDate: string;
  dateLabel: string;
  reason: string;
  adminRemarks: string | null;
  cancelledAt: string | null;
  createdAt: string;
}

export interface CreateLeaveRequestInput {
  childId: number;
  tripsAffected: TripsAffected;
  startDate: string;
  endDate: string;
  reason: string;
}

export const parentLeaveRequestsApi = {
  async listLeaveRequests(childId?: number): Promise<BackendLeaveRequestRecord[]> {
    const base = API_ENDPOINTS.PARENT.LEAVE_REQUESTS;
    const path = childId ? `${base}?childId=${encodeURIComponent(String(childId))}` : base;
    const res = await apiRequest<
      ApiSuccessEnvelope<{ requests: BackendLeaveRequestRecord[] }> | { requests: BackendLeaveRequestRecord[] }
    >(path);
    return unwrapApiEnvelope(res).requests || [];
  },

  async createLeaveRequest(payload: CreateLeaveRequestInput): Promise<BackendLeaveRequestRecord> {
    const res = await apiRequest<
      ApiSuccessEnvelope<{ request: BackendLeaveRequestRecord }> | { request: BackendLeaveRequestRecord }
    >(API_ENDPOINTS.PARENT.LEAVE_REQUESTS, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return unwrapApiEnvelope(res).request;
  },

  async cancelLeaveRequest(requestId: number): Promise<BackendLeaveRequestRecord> {
    const res = await apiRequest<
      ApiSuccessEnvelope<{ request: BackendLeaveRequestRecord }> | { request: BackendLeaveRequestRecord }
    >(API_ENDPOINTS.PARENT.LEAVE_REQUEST_CANCEL(requestId), {
      method: 'PATCH',
    });
    return unwrapApiEnvelope(res).request;
  },
};
