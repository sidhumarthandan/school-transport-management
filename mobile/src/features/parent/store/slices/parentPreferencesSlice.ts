import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { DEFAULT_NOTIFICATION_PREFS } from '../../constants/parentConstants';
import {
  ConnectivityOverride,
  NotificationPreferences,
} from '../../types/parent.types';

export interface ParentPreferencesState {
  selectedChildId: number | null;
  connectivityOverride: ConnectivityOverride;
  notificationPrefs: NotificationPreferences;
}

const initialState: ParentPreferencesState = {
  selectedChildId: null,
  connectivityOverride: 'auto',
  notificationPrefs: DEFAULT_NOTIFICATION_PREFS,
};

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

export default parentPreferencesSlice.reducer;
