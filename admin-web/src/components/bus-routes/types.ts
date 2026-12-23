export interface RouteStopItem {
  id?: number;
  stopOrder?: number;
  name: string;
  scheduledTime: string;
}

export interface BusRouteItem {
  id: number;
  busCode: string;
  registrationNumber: string;
  capacity: number;
  status: 'on_road' | 'idle' | 'maintenance';
  gpsStatus: 'live' | 'stale' | 'offline';
  routeId: number | null;
  routeCode: string;
  routeName: string;
  tripId: number | null;
  driverId: number | null;
  driverName: string | null;
  driverPhone: string | null;
  driverEmail?: string | null;
  driverLicense?: string | null;
  driverBadge?: string | null;
  attendantId: number | null;
  attendantName: string | null;
  attendantPhone: string | null;
  attendantEmail?: string | null;
  tripType: 'morning_pickup' | 'afternoon_drop';
  tripStatus: string | null;
  scheduledStart: string;
  nextStopName?: string | null;
  delayMinutes?: number;
  studentCount: number;
  attendanceSummary?: {
    total: number;
    boarded: number;
    dropped: number;
    pending: number;
    absent: number;
  };
  stops: RouteStopItem[];
}

export interface StaffOption {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  role: 'driver' | 'attendant' | 'parent';
}

export interface StaffOptionsResponse {
  drivers: StaffOption[];
  attendants: StaffOption[];
  parents: StaffOption[];
}
