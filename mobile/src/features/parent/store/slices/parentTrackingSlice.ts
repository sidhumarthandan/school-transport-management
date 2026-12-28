import { createAsyncThunk, createSelector, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { PARENT_DEFAULTS } from '../../constants/parentConstants';
import {
  buildEmergencyContacts,
  buildInitialAttendance,
  formatGpsTimestamp,
  mapBackendAlerts,
  mapBackendChildren,
  mapBackendStops,
} from '../../data/parentDataMapper';
import { syncStopsState } from '../../data/parentStopSync';
import { parentHomeApi } from '../../services/parentHomeApi';
import {
  ChildTrackingPayload,
  ChildTripPayload,
  parentTrackingApi,
} from '../../services/parentTrackingApi';
import {
  WsBusLocationEvent,
  WsStopArrivedEvent,
  WsTripStatusEvent,
} from '../../services/parentTrackingSocket';
import {
  AttendanceHistoryItem,
  ConnectivityMode,
  EmergencyContactItem,
  ParentAlertItem,
  ParentChildItem,
} from '../../types/parent.types';
import {
  ParentPreferencesState,
  selectConnectivityOverride,
  selectSelectedChildId,
} from './parentPreferencesSlice';

export interface ParentTrackingState {
  childrenList: ParentChildItem[];
  alerts: ParentAlertItem[];
  attendance: AttendanceHistoryItem[];
  emergencyContacts: EmergencyContactItem[];
  networkOffline: boolean;
  isSocketConnected: boolean;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
}

const initialState: ParentTrackingState = {
  childrenList: [],
  alerts: [],
  attendance: [],
  emergencyContacts: buildEmergencyContacts(''),
  networkOffline: false,
  isSocketConnected: false,
  loading: false,
  refreshing: false,
  error: null,
};

export const fetchParentHome = createAsyncThunk<
  {
    children: ParentChildItem[];
    alerts: ParentAlertItem[];
    emergencyContacts: EmergencyContactItem[];
  },
  { schoolName: string; isRefresh?: boolean },
  { rejectValue: string }
>('parentTracking/fetchHome', async ({ schoolName }, { rejectWithValue }) => {
  try {
    const payload = await parentHomeApi.getParentHome();
    const mappedChildren = mapBackendChildren(payload.children || [], schoolName);
    const mappedAlerts = mapBackendAlerts(payload.alerts || [], mappedChildren);
    const emergencyContacts = buildEmergencyContacts(
      payload.emergencyPhone,
      mappedChildren[0]
    );
    return {
      children: mappedChildren,
      alerts: mappedAlerts,
      emergencyContacts,
    };
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to load parent data'
    );
  }
});

export const fetchChildTracking = createAsyncThunk<
  { childId: number; tracking: ChildTrackingPayload },
  number,
  { rejectValue: string }
>('parentTracking/fetchChildTracking', async (childId, { rejectWithValue }) => {
  try {
    const tracking = await parentTrackingApi.getChildTracking(childId);
    return { childId, tracking };
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to load child tracking'
    );
  }
});

export const fetchChildTrip = createAsyncThunk<
  { childId: number; trip: ChildTripPayload },
  { childId: number; tripId?: number },
  { rejectValue: string }
>('parentTracking/fetchChildTrip', async ({ childId, tripId }, { rejectWithValue }) => {
  try {
    const trip = await parentTrackingApi.getChildTrip(childId, tripId);
    return { childId, trip };
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to load trip details'
    );
  }
});

const parentTrackingSlice = createSlice({
  name: 'parentTracking',
  initialState,
  reducers: {
    markAlertRead(state, action: PayloadAction<string>) {
      const target = state.alerts.find((item) => item.id === action.payload);
      if (target) {
        target.unread = false;
      }
    },
    setSocketConnected(state, action: PayloadAction<boolean>) {
      state.isSocketConnected = action.payload;
    },
    applyWsLocationUpdate(state, action: PayloadAction<WsBusLocationEvent>) {
      const loc = action.payload;
      state.childrenList = state.childrenList.map((child) => {
        if (loc.tripId !== null && child.tripId !== null && child.tripId !== loc.tripId) {
          return child;
        }
        const nextStopName =
          loc.nextStopName !== undefined ? loc.nextStopName : child.nextStopName;
        const nextTripStatus = loc.tripStatus || child.tripStatus;
        return {
          ...child,
          gpsStatus: loc.gpsStatus,
          lastGpsAtLabel: formatGpsTimestamp(loc.timestamp, loc.gpsStatus),
          busLocation: {
            latitude: loc.latitude,
            longitude: loc.longitude,
            speedKmph: loc.speedKmph,
            heading: loc.heading,
          },
          etaMinutes: loc.etaMinutes,
          progressPercent: loc.progressPercent,
          tripStatus: nextTripStatus,
          nextStopName: nextStopName || child.nextStopName,
          stops: syncStopsState(child.stops, nextStopName, nextTripStatus),
        };
      });
    },
    applyWsStopArrived(state, action: PayloadAction<WsStopArrivedEvent>) {
      const arrived = action.payload;
      state.childrenList = state.childrenList.map((child) => {
        if (arrived.tripId !== null && child.tripId !== null && child.tripId !== arrived.tripId) {
          return child;
        }
        const nextTripStatus =
          arrived.nextStopName === null ? 'completed' : child.tripStatus;
        const nextStops = syncStopsState(
          child.stops,
          arrived.nextStopName,
          nextTripStatus,
          { stopName: arrived.stopName, actualTime: arrived.actualTime }
        );

        return {
          ...child,
          tripStatus: nextTripStatus,
          nextStopName: arrived.nextStopName || arrived.stopName,
          progressPercent: arrived.nextStopName === null ? 100 : child.progressPercent,
          stops: nextStops,
          tripEvents: [
            ...child.tripEvents,
            {
              id: `ws-${Date.now()}-${arrived.stopName}`,
              time: arrived.actualTime,
              title: `Arrived at ${arrived.stopName}`,
              description: `${child.busCode} cleared ${arrived.stopName}.`,
              tone: 'success',
            },
          ],
        };
      });
    },
    applyWsTripStatusChanged(state, action: PayloadAction<WsTripStatusEvent>) {
      const statusEv = action.payload;
      state.childrenList = state.childrenList.map((child) => {
        if (statusEv.tripId !== null && child.tripId !== null && child.tripId !== statusEv.tripId) {
          return child;
        }
        return {
          ...child,
          tripStatus: statusEv.status,
          delayMinutes: statusEv.delayMinutes,
          progressPercent: statusEv.status === 'completed' ? 100 : child.progressPercent,
          stops: syncStopsState(child.stops, child.nextStopName, statusEv.status),
        };
      });
    },
    clearParentTracking(state) {
      state.childrenList = [];
      state.alerts = [];
      state.attendance = [];
      state.emergencyContacts = buildEmergencyContacts('');
      state.isSocketConnected = false;
      state.loading = false;
      state.refreshing = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchParentHome.pending, (state, action) => {
        state.error = null;
        if (action.meta.arg.isRefresh) {
          state.refreshing = true;
        } else {
          state.loading = true;
        }
      })
      .addCase(fetchParentHome.fulfilled, (state, action) => {
        state.loading = false;
        state.refreshing = false;
        state.networkOffline = false;
        state.error = null;
        state.childrenList = action.payload.children;
        state.alerts = action.payload.alerts;
        if (state.attendance.length === 0) {
          state.attendance = buildInitialAttendance(action.payload.children);
        }
        state.emergencyContacts = action.payload.emergencyContacts;
      })
      .addCase(fetchParentHome.rejected, (state, action) => {
        state.loading = false;
        state.refreshing = false;
        state.error = action.payload ?? 'Unable to load parent data';
        if (state.childrenList.length > 0) {
          state.networkOffline = true;
        }
      })
      .addCase(fetchChildTracking.fulfilled, (state, action) => {
        const { childId, tracking } = action.payload;
        state.networkOffline = false;
        state.childrenList = state.childrenList.map((child) => {
          if (child.id !== childId) return child;
          return {
            ...child,
            tripId: tracking.tripId ?? child.tripId,
            tripStatus: tracking.tripStatus ?? child.tripStatus,
            busCode: tracking.busCode || child.busCode,
            registrationNumber:
              tracking.registrationNumber || child.registrationNumber,
            gpsStatus: tracking.gpsStatus,
            lastGpsAtLabel: formatGpsTimestamp(tracking.lastGpsAt, tracking.gpsStatus),
            busLocation: tracking.busLocation,
            etaMinutes: tracking.etaMinutes,
            delayMinutes: tracking.delayMinutes,
            progressPercent: tracking.progressPercent,
            nextStopName: tracking.nextStopName || child.nextStopName,
            stops: tracking.stops?.length
              ? mapBackendStops(child.id, tracking.stops)
              : child.stops,
          };
        });
      })
      .addCase(fetchChildTrip.fulfilled, (state, action) => {
        const { childId, trip } = action.payload;
        state.childrenList = state.childrenList.map((child) => {
          if (child.id !== childId) return child;
          return {
            ...child,
            tripId: trip.tripId,
            tripDirection: trip.tripDirection,
            tripStatus: trip.tripStatus,
            delayMinutes: trip.delayMinutes,
            routeCode: trip.routeCode,
            routeName: trip.routeName,
            busCode: trip.busCode,
            registrationNumber: trip.registrationNumber,
            driverName: trip.driver.name || child.driverName,
            driverPhoneMasked: trip.driver.phoneMasked || child.driverPhoneMasked,
            attendantName: trip.attendant.name || child.attendantName,
            attendantPhoneMasked:
              trip.attendant.phoneMasked || child.attendantPhoneMasked,
            stops: trip.stops?.length ? mapBackendStops(child.id, trip.stops) : child.stops,
            tripEvents: trip.tripEvents?.length ? trip.tripEvents : child.tripEvents,
          };
        });
      });
  },
});

export const {
  markAlertRead,
  setSocketConnected,
  applyWsLocationUpdate,
  applyWsStopArrived,
  applyWsTripStatusChanged,
  clearParentTracking,
} = parentTrackingSlice.actions;

export const selectChildrenList = (state: {
  parentTracking: ParentTrackingState;
}) => state.parentTracking.childrenList;

export const selectSelectedChild = createSelector(
  [selectChildrenList, selectSelectedChildId],
  (childrenList, selectedChildId) => {
    if (childrenList.length === 0) return null;
    return childrenList.find((c) => c.id === selectedChildId) || childrenList[0];
  }
);

export const selectNetworkOffline = (state: {
  parentTracking: ParentTrackingState;
}) => state.parentTracking.networkOffline;

export const selectEffectiveConnectivity = createSelector(
  [
    selectConnectivityOverride,
    selectNetworkOffline,
    selectSelectedChild,
  ],
  (override, networkOffline, selectedChild): ConnectivityMode => {
    if (override !== 'auto') return override;
    if (networkOffline) return 'offline';
    return selectedChild?.gpsStatus || PARENT_DEFAULTS.GPS_STATUS;
  }
);

export const selectIsSocketConnected = (state: {
  parentTracking: ParentTrackingState;
}) => state.parentTracking.isSocketConnected;

export const selectAlerts = (state: { parentTracking: ParentTrackingState }) =>
  state.parentTracking.alerts;

export const selectUnreadAlertsCount = createSelector([selectAlerts], (alerts) =>
  alerts.filter((a) => a.unread).length
);

export const selectAttendance = (state: {
  parentTracking: ParentTrackingState;
}) => state.parentTracking.attendance;

export const selectEmergencyContacts = (state: {
  parentTracking: ParentTrackingState;
}) => state.parentTracking.emergencyContacts;

export const selectParentHomeStatus = createSelector(
  [
    (state: { parentTracking: ParentTrackingState }) =>
      state.parentTracking.loading,
    (state: { parentTracking: ParentTrackingState }) =>
      state.parentTracking.refreshing,
    (state: { parentTracking: ParentTrackingState }) =>
      state.parentTracking.error,
  ],
  (loading, refreshing, error) => ({ loading, refreshing, error })
);

export type TrackingRootSlice = {
  parentTracking: ParentTrackingState;
  parentPreferences: ParentPreferencesState;
};

export default parentTrackingSlice.reducer;
