export interface DriverItem {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  mustChangePassword: boolean;
  isActive: boolean;
  createdAt: string;
  licenseNumber: string;
  licenseExpiry: string;
  badgeNumber: string;
  emergencyContact: string;
  notes: string;
  vehicleId: number | null;
  busCode: string | null;
  registrationNumber: string | null;
  routeCode: string | null;
  routeName: string | null;
  tripId: number | null;
  tripStatus: string | null;
  scheduledStart: string | null;
  attendantName: string | null;
  attendantPhone: string | null;
  studentCount: number;
}

export interface DriverBusOption {
  id: number;
  busCode: string;
  registrationNumber: string;
  routeCode: string | null;
  routeName: string | null;
  currentDriverId: number | null;
  currentDriverName: string | null;
}

export interface DriversSummary {
  total: number;
  active: number;
  assigned: number;
  unassigned: number;
  disabled: number;
}
