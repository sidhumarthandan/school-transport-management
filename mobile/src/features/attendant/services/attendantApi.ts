import { apiRequest } from '../../../core/api/apiClient';
import { API_ENDPOINTS } from '../../../core/constants/apiEndpoints';
import {
  AttendanceSummary,
  AttendantRequestsResponse,
  AttendantStudent,
  BoardingStatus,
  SosIncident,
  StaffDashboardResponse,
  TripSessionType,
} from '../types/attendant.types';

export const attendantApi = {
  getDashboard: (tripType?: TripSessionType) => {
    const query = tripType ? `?tripType=${encodeURIComponent(tripType)}` : '';
    return apiRequest<StaffDashboardResponse>(`${API_ENDPOINTS.ATTENDANT.DASHBOARD}${query}`);
  },

  getRequests: () => apiRequest<AttendantRequestsResponse>(API_ENDPOINTS.ATTENDANT.REQUESTS),

  updateStudentAttendance: (
    studentId: number,
    status: BoardingStatus,
    absentReason?: string,
    tripType?: TripSessionType,
    extra?: { dropStopName?: string; receiverName?: string }
  ) =>
    apiRequest<{
      message: string;
      student: AttendantStudent | null;
      summary: AttendanceSummary;
      tripType: TripSessionType;
    }>(API_ENDPOINTS.ATTENDANT.STUDENT_ATTENDANCE(studentId), {
      method: 'PATCH',
      body: JSON.stringify({
        status,
        ...(absentReason ? { absentReason } : {}),
        ...(tripType ? { tripType } : {}),
        ...(extra?.dropStopName ? { dropStopName: extra.dropStopName } : {}),
        ...(extra?.receiverName ? { receiverName: extra.receiverName } : {}),
      }),
    }),

  bulkAttendance: (
    action: 'board_stop' | 'board_all' | 'drop_all',
    stopId?: number,
    tripType?: TripSessionType
  ) =>
    apiRequest<{
      message: string;
      updatedCount: number;
      students: AttendantStudent[];
      summary: AttendanceSummary;
      tripType: TripSessionType;
    }>(API_ENDPOINTS.ATTENDANT.BULK_ATTENDANCE, {
      method: 'POST',
      body: JSON.stringify({
        action,
        ...(stopId ? { stopId } : {}),
        ...(tripType ? { tripType } : {}),
      }),
    }),

  listSos: () =>
    apiRequest<{ incidents: SosIncident[] }>(API_ENDPOINTS.ATTENDANT.SOS),

  createSos: (payload: {
    title: string;
    description?: string;
    severity?: 'sos' | 'high' | 'medium';
    tripId?: number;
    busCode?: string;
  }) =>
    apiRequest<{ message: string; incident: SosIncident }>(API_ENDPOINTS.ATTENDANT.SOS, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  resolveSos: (incidentId: number) =>
    apiRequest<{ message: string }>(API_ENDPOINTS.ATTENDANT.SOS_RESOLVE(incidentId), {
      method: 'PATCH',
    }),
};
