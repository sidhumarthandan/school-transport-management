import { apiRequest } from '../../../core/api/apiClient';
import { API_ENDPOINTS } from '../../../core/constants/apiEndpoints';
import {
  BackendApiSuccessEnvelope,
  BackendParentStop,
} from '../data/parentDataMapper';
import {
  BusLocationPoint,
  ConnectivityMode,
  TripDirection,
  TripEventItem,
} from '../types/parent.types';

export interface ChildTrackingPayload {
  childId: number;
  tripId: number | null;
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

function unwrapResponse<T>(response: BackendApiSuccessEnvelope<T> | T): T {
  if (response && typeof response === 'object' && 'data' in response) {
    return response.data;
  }
  return response;
}

export const parentTrackingApi = {
  async getChildTracking(childId: number): Promise<ChildTrackingPayload> {
    const res = await apiRequest<
      BackendApiSuccessEnvelope<ChildTrackingPayload> | ChildTrackingPayload
    >(API_ENDPOINTS.PARENT.CHILD_TRACKING(childId));
    return unwrapResponse(res);
  },

  async getChildTrip(childId: number, tripId?: number): Promise<ChildTripPayload> {
    const base = API_ENDPOINTS.PARENT.CHILD_TRIP(childId);
    const path = tripId ? `${base}?tripId=${encodeURIComponent(String(tripId))}` : base;
    const res = await apiRequest<BackendApiSuccessEnvelope<ChildTripPayload> | ChildTripPayload>(
      path
    );
    return unwrapResponse(res);
  },
};
