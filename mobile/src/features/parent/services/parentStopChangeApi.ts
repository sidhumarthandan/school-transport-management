import { apiRequest } from '../../../core/api/apiClient';
import { ApiSuccessEnvelope, unwrapApiEnvelope } from '../../../core/api/unwrapApiEnvelope';
import { API_ENDPOINTS } from '../../../core/constants/apiEndpoints';
import { RequestStatus, TripsAffected } from '../types/parent.types';

export interface BackendStopChangeRecord {
  id: number;
  childId: number;
  childName: string;
  gradeSection: string;
  currentStopName: string | null;
  routeCode: string | null;
  type: 'pickup_change';
  tripsAffected: TripsAffected;
  temporaryStop: string;
  authorizedReceiver: string;
  status: RequestStatus;
  effectiveDate: string;
  dateLabel: string;
  reason: string;
  adminRemarks: string | null;
  reviewedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
}

export interface CreateStopChangeInput {
  childId: number;
  tripsAffected: TripsAffected;
  effectiveDate: string;
  temporaryStop: string;
  authorizedReceiver: string;
  reason: string;
}

export const parentStopChangeApi = {
  async listStopChangeRequests(childId?: number): Promise<BackendStopChangeRecord[]> {
    const base = API_ENDPOINTS.PARENT.STOP_CHANGE_REQUESTS;
    const path = childId ? `${base}?childId=${encodeURIComponent(String(childId))}` : base;
    const res = await apiRequest<
      | ApiSuccessEnvelope<{ requests: BackendStopChangeRecord[] }>
      | { requests: BackendStopChangeRecord[] }
    >(path);
    return unwrapApiEnvelope(res).requests || [];
  },

  async createStopChangeRequest(
    payload: CreateStopChangeInput
  ): Promise<BackendStopChangeRecord> {
    const res = await apiRequest<
      | ApiSuccessEnvelope<{ request: BackendStopChangeRecord }>
      | { request: BackendStopChangeRecord }
    >(API_ENDPOINTS.PARENT.STOP_CHANGE_REQUESTS, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return unwrapApiEnvelope(res).request;
  },

  async cancelStopChangeRequest(requestId: number): Promise<BackendStopChangeRecord> {
    const res = await apiRequest<
      | ApiSuccessEnvelope<{ request: BackendStopChangeRecord }>
      | { request: BackendStopChangeRecord }
    >(API_ENDPOINTS.PARENT.STOP_CHANGE_REQUEST_CANCEL(requestId), {
      method: 'PATCH',
    });
    return unwrapApiEnvelope(res).request;
  },
};
