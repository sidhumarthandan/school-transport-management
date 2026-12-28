import { createAsyncThunk, createSelector, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { PARENT_DEFAULTS } from '../../constants/parentConstants';
import { formatAlertTime } from '../../data/parentDataMapper';
import {
  BackendAlertRecord,
  parentNotificationsApi,
} from '../../services/parentNotificationsApi';
import { ParentAlertItem } from '../../types/parent.types';
import { fetchParentHome } from './parentTrackingSlice';

export interface ParentAlertsState {
  alerts: ParentAlertItem[];
  loading: boolean;
  markingAll: boolean;
  error: string | null;
}

const initialState: ParentAlertsState = {
  alerts: [],
  loading: false,
  markingAll: false,
  error: null,
};

function mapAlertRecord(record: BackendAlertRecord): ParentAlertItem {
  return {
    id: `api-${record.id}`,
    backendId: record.id,
    category: record.category || 'trip',
    severity: record.severity || 'info',
    title: record.title,
    message: record.message,
    childName: record.childName || PARENT_DEFAULTS.UNASSIGNED_LABEL,
    busCode: record.busCode || PARENT_DEFAULTS.UNASSIGNED_LABEL,
    tripLabel: record.routeCode || PARENT_DEFAULTS.EMPTY_LABEL,
    eventTime: formatAlertTime(record.createdAt),
    unread: !record.isRead,
  };
}

export const fetchParentAlerts = createAsyncThunk<
  ParentAlertItem[],
  number | undefined,
  { rejectValue: string }
>('parentAlerts/fetchList', async (childId, { rejectWithValue }) => {
  try {
    const res = await parentNotificationsApi.listAlerts(childId);
    return (res.alerts || []).map(mapAlertRecord);
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to load alerts'
    );
  }
});

export const markAlertReadThunk = createAsyncThunk<
  { uiId: string; backendId?: number },
  { uiId: string; backendId?: number },
  { rejectValue: string }
>('parentAlerts/markRead', async ({ uiId, backendId }, { rejectWithValue }) => {
  try {
    if (backendId) {
      await parentNotificationsApi.markAlertRead(backendId);
    }
    return { uiId, backendId };
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to mark alert read'
    );
  }
});

export const markAllAlertsReadThunk = createAsyncThunk<
  void,
  void,
  { rejectValue: string }
>('parentAlerts/markAllRead', async (_, { rejectWithValue }) => {
  try {
    await parentNotificationsApi.markAllAlertsRead();
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to mark all alerts read'
    );
  }
});

const parentAlertsSlice = createSlice({
  name: 'parentAlerts',
  initialState,
  reducers: {
    clearParentAlerts(state) {
      state.alerts = [];
      state.loading = false;
      state.markingAll = false;
      state.error = null;
    },
    prependLocalAlert(state, action: PayloadAction<ParentAlertItem>) {
      const exists = state.alerts.some((a) => a.id === action.payload.id);
      if (!exists) {
        state.alerts.unshift(action.payload);
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchParentHome.fulfilled, (state, action) => {
        state.alerts = action.payload.alerts;
      })
      .addCase(fetchParentAlerts.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchParentAlerts.fulfilled, (state, action) => {
        state.loading = false;
        state.alerts = action.payload;
        state.error = null;
      })
      .addCase(fetchParentAlerts.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? 'Unable to load alerts';
      })
      .addCase(markAlertReadThunk.pending, (state, action) => {
        const target = state.alerts.find((item) => item.id === action.meta.arg.uiId);
        if (target) {
          target.unread = false;
        }
      })
      .addCase(markAllAlertsReadThunk.pending, (state) => {
        state.markingAll = true;
        state.alerts = state.alerts.map((item) => ({ ...item, unread: false }));
      })
      .addCase(markAllAlertsReadThunk.fulfilled, (state) => {
        state.markingAll = false;
      })
      .addCase(markAllAlertsReadThunk.rejected, (state, action) => {
        state.markingAll = false;
        state.error = action.payload ?? 'Unable to mark all alerts read';
      });
  },
});

export const { clearParentAlerts, prependLocalAlert } = parentAlertsSlice.actions;

export const selectAlerts = (state: { parentAlerts: ParentAlertsState }) =>
  state.parentAlerts.alerts;

export const selectUnreadAlertsCount = createSelector([selectAlerts], (alerts) =>
  alerts.filter((a) => a.unread).length
);

export const selectAlertsMeta = createSelector(
  [
    (state: { parentAlerts: ParentAlertsState }) => state.parentAlerts.loading,
    (state: { parentAlerts: ParentAlertsState }) => state.parentAlerts.markingAll,
    (state: { parentAlerts: ParentAlertsState }) => state.parentAlerts.error,
  ],
  (loading, markingAll, error) => ({ loading, markingAll, error })
);

export default parentAlertsSlice.reducer;
