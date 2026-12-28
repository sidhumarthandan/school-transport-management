import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { useAuth } from '../../../store/authStore';
import { useParentTranslation } from './useParentUi';
import { parentTrackingSocket } from '../services/parentTrackingSocket';
import {
  clearParentAlerts,
  fetchParentAlerts,
} from '../store/slices/parentAlertsSlice';
import {
  clearParentAttendance,
  fetchParentAttendance,
} from '../store/slices/parentAttendanceSlice';
import {
  fetchDpdpConsent,
  resetConsentState,
  selectConsentState,
} from '../store/slices/parentConsentSlice';
import {
  clearParentRequests,
  fetchLeaveRequests,
} from '../store/slices/parentLeaveRequestsSlice';
import {
  fetchNotificationPrefs,
  selectConnectivityOverride,
  setSelectedChildId,
} from '../store/slices/parentPreferencesSlice';
import {
  clearParentStopChange,
  fetchStopChangeRequests,
} from '../store/slices/parentStopChangeSlice';
import {
  applyWsLocationUpdate,
  applyWsStopArrived,
  applyWsTripStatusChanged,
  clearParentTracking,
  fetchParentHome,
  selectSelectedChild,
  setSocketConnected,
} from '../store/slices/parentTrackingSlice';

export function useParentBootstrap(): void {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const { setLanguage } = useParentTranslation();
  const consent = useAppSelector(selectConsentState);
  const selectedChild = useAppSelector(selectSelectedChild);
  const connectivityOverride = useAppSelector(selectConnectivityOverride);

  useEffect(() => {
    if (!user?.id) {
      dispatch(resetConsentState());
      dispatch(clearParentTracking());
      dispatch(clearParentAlerts());
      dispatch(clearParentAttendance());
      dispatch(clearParentRequests());
      dispatch(clearParentStopChange());
      parentTrackingSocket.disconnect();
      return;
    }

    void dispatch(fetchDpdpConsent(user.id));

    return () => {
      parentTrackingSocket.disconnect();
    };
  }, [dispatch, user?.id]);

  const isConsented = Boolean(consent && !consent.requiresConsent);

  useEffect(() => {
    if (!isConsented) {
      parentTrackingSocket.disconnect();
      dispatch(clearParentTracking());
      dispatch(clearParentAlerts());
      dispatch(clearParentAttendance());
      dispatch(clearParentRequests());
      dispatch(clearParentStopChange());
      return;
    }

    void dispatch(fetchParentHome({ schoolName: user?.schoolName || '', isRefresh: false }))
      .unwrap()
      .then((res) => {
        if (res.children.length > 0) {
          dispatch(setSelectedChildId(res.children[0].id));
        }
      })
      .catch(() => {});

    void dispatch(fetchNotificationPrefs())
      .unwrap()
      .then((prefs) => {
        if (prefs.preferredLanguage) {
          setLanguage(prefs.preferredLanguage);
        }
      })
      .catch(() => {});

    void dispatch(fetchLeaveRequests(undefined));
    void dispatch(fetchStopChangeRequests(undefined));
    void dispatch(fetchParentAttendance(undefined));

    void parentTrackingSocket.connect({
      onConnectionChange: (connected) => dispatch(setSocketConnected(connected)),
      onLocationUpdate: (loc) => dispatch(applyWsLocationUpdate(loc)),
      onStopArrived: (arrived) => {
        dispatch(applyWsStopArrived(arrived));
        void dispatch(fetchParentAlerts(undefined));
      },
      onTripStatusChanged: (statusEv) => dispatch(applyWsTripStatusChanged(statusEv)),
    });

    return () => {
      parentTrackingSocket.disconnect();
    };
  }, [dispatch, isConsented, setLanguage, user?.schoolName]);

  useEffect(() => {
    if (!isConsented || connectivityOverride === 'offline') {
      parentTrackingSocket.subscribeChild(null);
      return;
    }
    parentTrackingSocket.subscribeChild(selectedChild?.id ?? null);
  }, [isConsented, selectedChild?.id, connectivityOverride]);
}
