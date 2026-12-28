import { apiRequest } from '../../../core/api/apiClient';
import { ApiSuccessEnvelope, unwrapApiEnvelope } from '../../../core/api/unwrapApiEnvelope';
import { API_ENDPOINTS } from '../../../core/constants/apiEndpoints';
import { BackendParentStop } from '../data/parentDataMapper';
import {
  BusLocationPoint,
  ConnectivityMode,
  TripDirection,
  TripEventItem,
} from '../types/parent.types';

export interface ChildTrackingPayload {
  childId: number;
  tripId: number | null;
  tripStatus?: string | null;
  busCode: string | null;
  registrationNumber: string | null;
  gpsStatus: ConnectivityMode;
  lastGpsAt: string | null;
  busLocation: BusLocationPoint | null;
  etaMinutes: number;
  delayMinutes: number;
  progressPercent: number;
  nextStopId: number | null;
  nextStopName: string | null;
  stops: BackendParentStop[];
}

export interface ChildTripPayload {
  tripId: number;
  tripDirection: TripDirection;
  tripStatus: string;
  scheduledStart: string;
  delayMinutes: number;
  routeCode: string;
  routeName: string;
  busCode: string;
  registrationNumber: string;
  driver: { name: string | null; phoneMasked: string | null };
  attendant: { name: string | null; phoneMasked: string | null };
  stops: BackendParentStop[];
  tripEvents: TripEventItem[];
}

export const parentTrackingApi = {
  async getChildTracking(childId: number): Promise<ChildTrackingPayload> {
    const res = await apiRequest<
      ApiSuccessEnvelope<ChildTrackingPayload> | ChildTrackingPayload
    >(API_ENDPOINTS.PARENT.CHILD_TRACKING(childId));
    return unwrapApiEnvelope(res);
  },

  async getChildTrip(childId: number, tripId?: number): Promise<ChildTripPayload> {
    const base = API_ENDPOINTS.PARENT.CHILD_TRIP(childId);
    const path = tripId ? `${base}?tripId=${encodeURIComponent(String(tripId))}` : base;
    const res = await apiRequest<ApiSuccessEnvelope<ChildTripPayload> | ChildTripPayload>(
      path
    );
    return unwrapApiEnvelope(res);
  },
};
