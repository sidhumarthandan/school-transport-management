import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { DEFAULT_NOTIFICATION_PREFS } from '../../constants/parentConstants';
import {
  BackendNotificationPrefsPayload,
  parentNotificationsApi,
} from '../../services/parentNotificationsApi';
import {
  ConnectivityOverride,
  NotificationPreferences,
  ParentLanguage,
} from '../../types/parent.types';

export interface ParentPreferencesState {
  selectedChildId: number | null;
  connectivityOverride: ConnectivityOverride;
  notificationPrefs: NotificationPreferences;
  preferredLanguage: ParentLanguage;
  syncingPrefs: boolean;
}

const initialState: ParentPreferencesState = {
  selectedChildId: null,
  connectivityOverride: 'auto',
  notificationPrefs: DEFAULT_NOTIFICATION_PREFS,
  preferredLanguage: 'en',
  syncingPrefs: false,
};

export const fetchNotificationPrefs = createAsyncThunk<
  BackendNotificationPrefsPayload,
  void,
  { rejectValue: string }
>('parentPreferences/fetchPrefs', async (_, { rejectWithValue }) => {
  try {
    return await parentNotificationsApi.getPreferences();
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to load notification preferences'
    );
  }
});

export const updateNotificationPrefsThunk = createAsyncThunk<
  BackendNotificationPrefsPayload,
  NotificationPreferences & { preferredLanguage?: ParentLanguage },
  { rejectValue: string }
>('parentPreferences/updatePrefs', async (payload, { rejectWithValue }) => {
  try {
    return await parentNotificationsApi.updatePreferences(payload);
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to update notification preferences'
    );
  }
});

const parentPreferencesSlice = createSlice({
  name: 'parentPreferences',
  initialState,
  reducers: {
    setSelectedChildId(state, action: PayloadAction<number | null>) {
      state.selectedChildId = action.payload;
    },
    setConnectivityOverride(state, action: PayloadAction<ConnectivityOverride>) {
      state.connectivityOverride = action.payload;
    },
    toggleNotificationPref(
      state,
      action: PayloadAction<keyof NotificationPreferences>
    ) {
      const key = action.payload;
      state.notificationPrefs[key] = !state.notificationPrefs[key];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchNotificationPrefs.fulfilled, (state, action) => {
        state.notificationPrefs = {
          approachingStop: action.payload.approachingStop,
          boardingDropoff: action.payload.boardingDropoff,
          delaysEmergencies: action.payload.delaysEmergencies,
          offlineMorningReminder: action.payload.offlineMorningReminder,
        };
        state.preferredLanguage = action.payload.preferredLanguage;
      })
      .addCase(updateNotificationPrefsThunk.pending, (state, action) => {
        state.syncingPrefs = true;
        state.notificationPrefs = {
          approachingStop: action.meta.arg.approachingStop,
          boardingDropoff: action.meta.arg.boardingDropoff,
          delaysEmergencies: action.meta.arg.delaysEmergencies,
          offlineMorningReminder: action.meta.arg.offlineMorningReminder,
        };
        if (action.meta.arg.preferredLanguage) {
          state.preferredLanguage = action.meta.arg.preferredLanguage;
        }
      })
      .addCase(updateNotificationPrefsThunk.fulfilled, (state, action) => {
        state.syncingPrefs = false;
        state.notificationPrefs = {
          approachingStop: action.payload.approachingStop,
          boardingDropoff: action.payload.boardingDropoff,
          delaysEmergencies: action.payload.delaysEmergencies,
          offlineMorningReminder: action.payload.offlineMorningReminder,
        };
        state.preferredLanguage = action.payload.preferredLanguage;
      })
      .addCase(updateNotificationPrefsThunk.rejected, (state) => {
        state.syncingPrefs = false;
      });
  },
});

export const {
  setSelectedChildId,
  setConnectivityOverride,
  toggleNotificationPref,
} = parentPreferencesSlice.actions;

export const selectSelectedChildId = (state: {
  parentPreferences: ParentPreferencesState;
}) => state.parentPreferences.selectedChildId;

export const selectConnectivityOverride = (state: {
  parentPreferences: ParentPreferencesState;
}) => state.parentPreferences.connectivityOverride;

export const selectNotificationPrefs = (state: {
  parentPreferences: ParentPreferencesState;
}) => state.parentPreferences.notificationPrefs;

export const selectPreferredLanguage = (state: {
  parentPreferences: ParentPreferencesState;
}) => state.parentPreferences.preferredLanguage;

export default parentPreferencesSlice.reducer;
