import { configureStore } from '@reduxjs/toolkit';
import parentAlertsReducer from '../features/parent/store/slices/parentAlertsSlice';
import parentAttendanceReducer from '../features/parent/store/slices/parentAttendanceSlice';
import parentConsentReducer from '../features/parent/store/slices/parentConsentSlice';
import parentLeaveRequestsReducer from '../features/parent/store/slices/parentLeaveRequestsSlice';
import parentPreferencesReducer from '../features/parent/store/slices/parentPreferencesSlice';
import parentStopChangeReducer from '../features/parent/store/slices/parentStopChangeSlice';
import parentTrackingReducer from '../features/parent/store/slices/parentTrackingSlice';

export const store = configureStore({
  reducer: {
    parentPreferences: parentPreferencesReducer,
    parentConsent: parentConsentReducer,
    parentTracking: parentTrackingReducer,
    parentAlerts: parentAlertsReducer,
    parentAttendance: parentAttendanceReducer,
    parentLeaveRequests: parentLeaveRequestsReducer,
    parentStopChange: parentStopChangeReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
