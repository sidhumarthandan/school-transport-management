export interface StudentItem {
  id: number;
  fullName: string;
  gradeSection: string;
  boardingStatus: 'pending' | 'boarded' | 'dropped' | 'absent';
  boardedAt?: string | null;
  droppedAt?: string | null;
  absentReason?: string | null;
  parentId: number | null;
  parentName: string;
  parentPhone: string;
  parentEmail: string;
  vehicleId: number;
  busCode: string;
  routeId: number;
  routeCode: string;
  routeName: string;
  pickupStopId: number;
  stopName: string;
  stopOrder: number;
  stopTime: string;
}
