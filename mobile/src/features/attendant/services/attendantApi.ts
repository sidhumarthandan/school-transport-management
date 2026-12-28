import { apiRequest } from '../../../core/api/apiClient';
import {
  AttendanceSummary,
  AttendantStudent,
  BoardingStatus,
  SosIncident,
  StaffDashboardResponse,
} from '../types/attendant.types';

export const attendantApi = {
  getDashboard: () => apiRequest<StaffDashboardResponse>('/api/transport/attendant/dashboard'),

  updateStudentAttendance: (
    studentId: number,
    status: BoardingStatus,
    absentReason?: string
  ) =>
    apiRequest<{
      message: string;
      student: AttendantStudent | null;
      summary: AttendanceSummary;
    }>(`/api/transport/attendant/students/${studentId}/attendance`, {
      method: 'PATCH',
      body: JSON.stringify({ status, ...(absentReason ? { absentReason } : {}) }),
    }),

  bulkAttendance: (action: 'board_stop' | 'drop_all', stopId?: number) =>
    apiRequest<{
      message: string;
      updatedCount: number;
      students: AttendantStudent[];
      summary: AttendanceSummary;
    }>('/api/transport/attendant/attendance/bulk', {
      method: 'POST',
      body: JSON.stringify({ action, ...(stopId ? { stopId } : {}) }),
    }),

  createSos: (payload: {
    title: string;
    description?: string;
    severity?: 'sos' | 'high' | 'medium';
    tripId?: number;
    busCode?: string;
  }) =>
    apiRequest<{ message: string; incident: SosIncident }>('/api/transport/sos', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  resolveSos: (incidentId: number) =>
    apiRequest<{ message: string }>(`/api/transport/sos/${incidentId}/resolve`, {
      method: 'PATCH',
    }),

  deleteSos: (incidentId: number) =>
    apiRequest<{ message: string }>(`/api/transport/sos/${incidentId}`, {
      method: 'DELETE',
    }),

  updateTripStatus: (payload: {
    status?: 'scheduled' | 'in_progress' | 'completed';
    tripType?: 'morning_pickup' | 'evening_drop';
    nextStopName?: string;
    delayMinutes?: number;
  }) =>
    apiRequest<{
      message: string;
      status: string;
      tripType: string;
      nextStopName: string;
      delayMinutes: number;
    }>(
      '/api/transport/trip/status',
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    ),
};
