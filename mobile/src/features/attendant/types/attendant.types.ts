export type BoardingStatus = 'pending' | 'boarded' | 'dropped' | 'absent';

export interface AssignedTrip {
  id: number;
  routeId: number;
  vehicleId: number;
  tripType: string;
  status: string;
  scheduledStart: string;
  nextStopName: string;
  delayMinutes: number;
  routeCode: string;
  routeName: string;
  busCode: string;
  registrationNumber: string;
  driverName: string | null;
  driverPhone: string | null;
  attendantName: string | null;
  attendantPhone: string | null;
}

export interface RouteStop {
  id: number;
  stopOrder: number;
  name: string;
  scheduledTime: string;
}

export interface AttendantStudent {
  id: number;
  fullName: string;
  gradeSection: string;
  boardingStatus: BoardingStatus;
  etaMinutes: number;
  boardedAt: string | null;
  droppedAt: string | null;
  absentReason: string | null;
  parentId: number | null;
  parentName: string;
  parentPhone: string;
  parentEmail: string;
  stopId: number;
  stopOrder: number;
  stopName: string;
  stopTime: string;
}

export interface AttendanceSummary {
  total: number;
  boarded: number;
  pending: number;
  dropped: number;
  absent: number;
}

export interface SosIncident {
  id: number;
  severity: 'sos' | 'high' | 'medium';
  title: string;
  description: string | null;
  busCode: string | null;
  status: 'open' | 'resolved';
  createdAt: string;
  resolutionNote?: string | null;
  reporterName: string;
}

export interface EmergencyContact {
  id: number;
  label: string;
  phone: string;
}

export interface StaffDashboardResponse {
  assignedTrip: AssignedTrip | null;
  stops: RouteStop[];
  students: AttendantStudent[];
  summary: AttendanceSummary;
  incidents: SosIncident[];
  emergencyPhone: string;
  emergencyContacts?: EmergencyContact[];
}

export type AttendantStackParamList = {
  AttendantTabs: undefined;
  StudentList: undefined;
  StudentDetails: { studentId: number; readOnly?: boolean };
  Boarding: undefined;
  Deboarding: undefined;
  AttendanceSummary: undefined;
  AbsentList: undefined;
  SosEmergency: undefined;
};
