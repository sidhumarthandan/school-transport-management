export type BoardingStatus = 'pending' | 'boarded' | 'dropped' | 'absent';
export type TripSessionType = 'morning_pickup' | 'afternoon_drop';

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
  reporterName: string;
}

export interface StaffDashboardResponse {
  assignedTrip: AssignedTrip | null;
  tripType: TripSessionType;
  defaultTripType: TripSessionType;
  stops: RouteStop[];
  students: AttendantStudent[];
  summary: AttendanceSummary;
  incidents: SosIncident[];
  emergencyPhone: string;
}

export type TransportRequestType = 'leave' | 'pickup_change';
export type TransportRequestStatus = 'pending' | 'confirmed' | 'approved' | 'rejected' | 'cancelled';

export interface AttendantTransportRequest {
  id: number;
  studentId: number;
  studentName: string;
  gradeSection: string;
  stopName: string | null;
  stopOrder: number | null;
  parentName: string;
  parentPhone: string;
  type: TransportRequestType;
  tripsAffected: 'Both' | 'Morning Only' | 'Afternoon Only';
  status: TransportRequestStatus;
  startDate: string;
  endDate: string;
  effectiveDate: string;
  temporaryStop: string | null;
  authorizedReceiver: string | null;
  reason: string;
  adminRemarks: string | null;
  createdAt: string;
  isToday: boolean;
}

export interface AttendantRequestsSummary {
  total: number;
  todayCount: number;
  leaveCount: number;
  stopChangeCount: number;
  approvedCount: number;
  pendingCount: number;
}

export interface AttendantRequestsResponse {
  requests: AttendantTransportRequest[];
  summary: AttendantRequestsSummary;
}

export type AttendantStackParamList = {
  AttendantTabs: undefined;
  StudentList: undefined;
  StudentDetails: { studentId: number };
  Boarding: undefined;
  Deboarding: undefined;
  AttendanceSummary: undefined;
  AbsentList: undefined;
  Requests: undefined;
  SosEmergency: undefined;
};
