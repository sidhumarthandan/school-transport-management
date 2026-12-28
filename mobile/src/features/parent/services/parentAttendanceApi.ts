import { apiRequest } from '../../../core/api/apiClient';
import { ApiSuccessEnvelope, unwrapApiEnvelope } from '../../../core/api/unwrapApiEnvelope';
import { API_ENDPOINTS } from '../../../core/constants/apiEndpoints';
import { AttendanceHistoryItem, AttendanceSummary } from '../types/parent.types';

export interface AttendanceHistoryResponse {
  records: AttendanceHistoryItem[];
  summary: AttendanceSummary;
}

export const parentAttendanceApi = {
  async getAttendanceHistory(params?: {
    childId?: number;
    direction?: 'all' | 'pickup' | 'dropoff';
  }): Promise<AttendanceHistoryResponse> {
    const query = new URLSearchParams();
    if (params?.childId) query.set('childId', String(params.childId));
    if (params?.direction && params.direction !== 'all') {
      query.set('direction', params.direction);
    }
    const qs = query.toString();
    const path = qs
      ? `${API_ENDPOINTS.PARENT.ATTENDANCE}?${qs}`
      : API_ENDPOINTS.PARENT.ATTENDANCE;

    const res = await apiRequest<
      ApiSuccessEnvelope<AttendanceHistoryResponse> | AttendanceHistoryResponse
    >(path);
    return unwrapApiEnvelope(res);
  },
};
