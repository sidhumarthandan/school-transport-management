import { configureStore } from '@reduxjs/toolkit';
import attendantReducer from '../features/attendant/store/slices/attendantSlice';
import parentConsentReducer from '../features/parent/store/slices/parentConsentSlice';
import parentLeaveRequestsReducer from '../features/parent/store/slices/parentLeaveRequestsSlice';
import parentPreferencesReducer from '../features/parent/store/slices/parentPreferencesSlice';
import parentStopChangeReducer from '../features/parent/store/slices/parentStopChangeSlice';
import parentTrackingReducer from '../features/parent/store/slices/parentTrackingSlice';

export const store = configureStore({
  reducer: {
    attendant: attendantReducer,
    parentPreferences: parentPreferencesReducer,
    parentConsent: parentConsentReducer,
    parentTracking: parentTrackingReducer,
    parentLeaveRequests: parentLeaveRequestsReducer,
    parentStopChange: parentStopChangeReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
