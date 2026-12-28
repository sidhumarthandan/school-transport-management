export type ParentLanguage = 'en' | 'ta';
export type ParentThemeMode = 'light' | 'dark';

export type ConnectivityMode = 'live' | 'stale' | 'offline';
export type ConnectivityOverride = 'auto' | ConnectivityMode;

export type GuardianScope = 'Primary Guardian' | 'Secondary Guardian';

export type TripDirection = 'Morning Pickup' | 'Afternoon Drop-off';

export type StopProgressState = 'completed' | 'current' | 'upcoming';

export interface RouteStopItem {
  id: string;
  order: number;
  name: string;
  landmark?: string;
  latitude?: number | null;
  longitude?: number | null;
  scheduledTime: string;
  actualTime?: string;
  isYourStop?: boolean;
  isSchool?: boolean;
  state: StopProgressState;
}

export interface BusLocationPoint {
  latitude: number;
  longitude: number;
  speedKmph: number;
  heading: number;
}

export interface TripEventItem {
  id: string;
  time: string;
  title: string;
  description: string;
  tone: 'info' | 'success' | 'warning';
}

export interface ParentChildItem {
  id: number;
  fullName: string;
  gradeSection: string;
  schoolName: string;
  guardianScope: GuardianScope;
  boardingStatus: 'pending' | 'boarded' | 'dropped' | 'absent';
  latestAttendanceLabel: string;
  latestAttendanceTime: string;
  etaMinutes: number;
  pickupStopName: string;
  pickupLandmark: string;
  morningPickupTime: string;
  afternoonDropTime: string;
  routeCode: string;
  routeName: string;
  busCode: string;
  registrationNumber: string;
  driverName: string;
  driverPhoneMasked: string;
  attendantName: string;
  attendantPhoneMasked: string;
  gpsStatus: ConnectivityMode;
  lastGpsAtLabel: string;
  busLocation?: BusLocationPoint | null;
  tripId?: number | null;
  tripDirection: TripDirection;
  tripStatus: string;
  nextStopName: string;
  delayMinutes: number;
  progressPercent: number;
  stops: RouteStopItem[];
  tripEvents: TripEventItem[];
}

export type AlertCategory = 'approaching' | 'boarding' | 'trip' | 'delay' | 'emergency';

export interface ParentAlertItem {
  id: string;
  backendId?: number;
  category: AlertCategory;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  childName: string;
  busCode: string;
  tripLabel: string;
  eventTime: string;
  unread: boolean;
}

export interface AttendanceHistoryItem {
  id: string;
  childId: number;
  childName?: string;
  attendanceDate?: string;
  dateLabel: string;
  busCode: string;
  direction: TripDirection;
  stopName: string;
  boardingStatus: 'Boarded' | 'Pending' | 'Absent';
  boardingTime: string;
  deboardingStatus: 'Dropped' | 'Pending' | 'N/A';
  deboardingTime: string;
  absentReason?: string | null;
}

export interface AttendanceSummary {
  total: number;
  boarded: number;
  dropped: number;
  absent: number;
  pending: number;
}

export type RequestType = 'leave' | 'pickup_change';
export type RequestStatus = 'PENDING' | 'CONFIRMED' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type TripsAffected = 'Both' | 'Morning Only' | 'Afternoon Only';

export interface TransportRequestItem {
  id: string;
  backendId?: number;
  childId: number;
  childName: string;
  type: RequestType;
  status: RequestStatus;
  tripsAffected: TripsAffected;
  dateLabel: string;
  startDate?: string;
  endDate?: string;
  reason: string;
  temporaryStop?: string;
  authorizedReceiver?: string;
  adminRemarks?: string;
  createdAtLabel: string;
}

export interface EmergencyContactItem {
  id: string;
  title: string;
  subtitle: string;
  phone: string;
  displayPhone: string;
  badge: string;
  priority: 'critical' | 'primary' | 'secondary';
}

export interface NotificationPreferences {
  approachingStop: boolean;
  boardingDropoff: boolean;
  delaysEmergencies: boolean;
  offlineMorningReminder: boolean;
}

export type ConsentStatus = 'pending' | 'accepted' | 'withdrawn';

export interface ConsentAuditItem {
  id: number;
  action: 'accepted' | 'withdrawn';
  consentVersion: string;
  details: string;
  createdAt: string;
}

export interface DpdpConsentState {
  status: ConsentStatus;
  consentVersion: string;
  currentVersion: string;
  requiresConsent: boolean;
  allowLiveTracking: boolean;
  allowAttendanceAlerts: boolean;
  allowNotifications: boolean;
  acceptedAt: string | null;
  withdrawnAt: string | null;
  schoolName: string;
  campusName: string;
  grievancePhone: string;
  history: ConsentAuditItem[];
}

export type ParentStackParamList = {
  ParentTabs: { screen?: 'Home' | 'TrackBus' | 'Alerts' | 'Profile' } | undefined;
  ChildTransportDetails: { childId?: number } | undefined;
  TripDetails: { childId?: number } | undefined;
  AttendanceHistory: { childId?: number } | undefined;
  NotificationDetails: { alertId: string };
  Requests: { childId?: number } | undefined;
  LeaveRequest: { childId?: number } | undefined;
  PickupDropChange: { childId?: number } | undefined;
  EmergencyContacts: undefined;
  SecurityConsent: undefined;
};
