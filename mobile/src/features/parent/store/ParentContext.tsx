import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from '../../../core/api/apiClient';
import { API_ENDPOINTS } from '../../../core/constants/apiEndpoints';
import { useAuth } from '../../../store/authStore';
import {
  DEFAULT_NOTIFICATION_PREFS,
  PARENT_DEFAULTS,
} from '../constants/parentConstants';
import {
  BackendApiSuccessEnvelope,
  BackendParentPayload,
  buildEmergencyContacts,
  buildInitialAttendance,
  buildInitialRequests,
  formatGpsTimestamp,
  mapBackendAlerts,
  mapBackendChildren,
  mapBackendStops,
} from '../data/parentDataMapper';
import { PARENT_TRANSLATIONS, ParentTranslationKey } from '../localization/translations';
import { parentTrackingApi } from '../services/parentTrackingApi';
import { parentTrackingSocket } from '../services/parentTrackingSocket';
import { getParentColors, ParentColors } from '../theme/parentTheme';
import {
  AttendanceHistoryItem,
  ConnectivityMode,
  ConnectivityOverride,
  EmergencyContactItem,
  NotificationPreferences,
  ParentAlertItem,
  ParentChildItem,
  ParentLanguage,
  ParentThemeMode,
  TransportRequestItem,
  TripsAffected,
} from '../types/parent.types';

const THEME_STORAGE_KEY = 'school_transport_parent_theme';

function syncStopsState(
  stops: ParentChildItem['stops'],
  nextStopName: string | null | undefined,
  tripStatus: string | null | undefined,
  arrivedStop?: { stopName: string; actualTime: string }
): ParentChildItem['stops'] {
  if (stops.length === 0) return stops;

  if (tripStatus === 'completed') {
    return stops.map((s) => ({
      ...s,
      state: 'completed' as const,
      ...(arrivedStop && s.name.toLowerCase() === arrivedStop.stopName.toLowerCase()
        ? { actualTime: arrivedStop.actualTime }
        : { actualTime: s.actualTime || s.scheduledTime }),
    }));
  }

  const targetName = nextStopName?.toLowerCase();
  const targetIdx = targetName
    ? stops.findIndex((s) => s.name.toLowerCase() === targetName)
    : -1;

  if (targetIdx < 0 && !arrivedStop) {
    return stops;
  }

  return stops.map((s, idx) => {
    const isJustArrived =
      arrivedStop && s.name.toLowerCase() === arrivedStop.stopName.toLowerCase();

    let nextState = s.state;
    if (targetIdx >= 0) {
      nextState = idx < targetIdx ? 'completed' : idx === targetIdx ? 'current' : 'upcoming';
    } else if (isJustArrived) {
      nextState = 'completed';
    }

    return {
      ...s,
      state: nextState,
      ...(isJustArrived
        ? { actualTime: arrivedStop.actualTime }
        : nextState === 'completed' && !s.actualTime
          ? { actualTime: s.scheduledTime }
          : {}),
    };
  });
}

interface LeaveInput {
  childId: number;
  tripsAffected: TripsAffected;
  startDate: string;
  endDate: string;
  reason: string;
}

interface PickupChangeInput {
  childId: number;
  tripsAffected: TripsAffected;
  effectiveDate: string;
  temporaryStop: string;
  authorizedReceiver: string;
  reason: string;
}

interface ParentContextValue {
  language: ParentLanguage;
  setLanguage: (lang: ParentLanguage) => void;
  t: (key: ParentTranslationKey) => string;

  themeMode: ParentThemeMode;
  setThemeMode: (mode: ParentThemeMode) => void;
  colors: ParentColors;

  childrenList: ParentChildItem[];
  selectedChild: ParentChildItem | null;
  selectedChildId: number | null;
  setSelectedChildId: (id: number) => void;

  connectivityOverride: ConnectivityOverride;
  setConnectivityOverride: (mode: ConnectivityOverride) => void;
  effectiveConnectivity: ConnectivityMode;
  isSocketConnected: boolean;

  refreshChildTracking: (childId: number) => Promise<void>;
  refreshChildTrip: (childId: number, tripId?: number) => Promise<void>;

  alerts: ParentAlertItem[];
  unreadAlertsCount: number;
  markAlertRead: (id: string) => void;

  attendance: AttendanceHistoryItem[];
  requests: TransportRequestItem[];
  submitLeaveRequest: (input: LeaveInput) => void;
  submitPickupDropRequest: (input: PickupChangeInput) => void;
  cancelRequest: (requestId: string) => void;

  emergencyContacts: EmergencyContactItem[];

  notificationPrefs: NotificationPreferences;
  toggleNotificationPref: (key: keyof NotificationPreferences) => void;

  loading: boolean;
  refreshing: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const ParentContext = createContext<ParentContextValue | undefined>(undefined);

export function ParentProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const systemScheme = useColorScheme();
  const [language, setLanguage] = useState<ParentLanguage>(PARENT_DEFAULTS.LANGUAGE);
  const [themeMode, setThemeModeState] = useState<ParentThemeMode>(
    systemScheme === 'dark' ? 'dark' : 'light'
  );
  const [childrenList, setChildrenList] = useState<ParentChildItem[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<number | null>(null);
  const [connectivityOverride, setConnectivityOverride] = useState<ConnectivityOverride>('auto');
  const [networkOffline, setNetworkOffline] = useState(false);
  const [isSocketConnected, setIsSocketConnected] = useState(false);

  const [alerts, setAlerts] = useState<ParentAlertItem[]>([]);
  const [attendance, setAttendance] = useState<AttendanceHistoryItem[]>([]);
  const [requests, setRequests] = useState<TransportRequestItem[]>([]);
  const [emergencyContacts, setEmergencyContacts] = useState<EmergencyContactItem[]>(() =>
    buildEmergencyContacts('')
  );
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPreferences>(
    DEFAULT_NOTIFICATION_PREFS
  );

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(
    async (isRefresh = false) => {
      try {
        setError(null);
        if (isRefresh) setRefreshing(true);
        else setLoading(true);

        const response = await apiRequest<
          BackendApiSuccessEnvelope<BackendParentPayload> | BackendParentPayload
        >(API_ENDPOINTS.HOME.PARENT);
        const payload = 'data' in response ? response.data : response;
        const schoolName = user?.schoolName || '';
        const mappedChildren = mapBackendChildren(payload.children || [], schoolName);

        setNetworkOffline(false);
        setChildrenList(mappedChildren);
        setSelectedChildId((prev) =>
          prev && mappedChildren.some((c) => c.id === prev) ? prev : mappedChildren[0]?.id ?? null
        );
        setAlerts(mapBackendAlerts(payload.alerts || [], mappedChildren));
        setAttendance((prev) => (prev.length > 0 ? prev : buildInitialAttendance(mappedChildren)));
        setRequests((prev) => (prev.length > 0 ? prev : buildInitialRequests(mappedChildren)));
        setEmergencyContacts(buildEmergencyContacts(payload.emergencyPhone, mappedChildren[0]));
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to load parent data';
        setError(msg);
        if (childrenList.length > 0) {
          setNetworkOffline(true);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user?.schoolName, childrenList.length]
  );

  const refreshChildTracking = useCallback(async (childId: number) => {
    try {
      const tracking = await parentTrackingApi.getChildTracking(childId);
      setNetworkOffline(false);
      setChildrenList((prev) =>
        prev.map((child) => {
          if (child.id !== childId) return child;
          return {
            ...child,
            tripId: tracking.tripId ?? child.tripId,
            busCode: tracking.busCode || child.busCode,
            registrationNumber: tracking.registrationNumber || child.registrationNumber,
            gpsStatus: tracking.gpsStatus,
            lastGpsAtLabel: formatGpsTimestamp(tracking.lastGpsAt, tracking.gpsStatus),
            busLocation: tracking.busLocation,
            etaMinutes: tracking.etaMinutes,
            delayMinutes: tracking.delayMinutes,
            progressPercent: tracking.progressPercent,
            nextStopName: tracking.nextStopName || child.nextStopName,
            stops: tracking.stops?.length ? mapBackendStops(child.id, tracking.stops) : child.stops,
          };
        })
      );
    } catch {
      // Preserve cached route timeline when network drops
    }
  }, []);

  const refreshChildTrip = useCallback(async (childId: number, tripId?: number) => {
    try {
      const trip = await parentTrackingApi.getChildTrip(childId, tripId);
      setChildrenList((prev) =>
        prev.map((child) => {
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
            attendantPhoneMasked: trip.attendant.phoneMasked || child.attendantPhoneMasked,
            stops: trip.stops?.length ? mapBackendStops(child.id, trip.stops) : child.stops,
            tripEvents: trip.tripEvents?.length ? trip.tripEvents : child.tripEvents,
          };
        })
      );
    } catch {
      // Preserve cached trip view if request fails
    }
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((saved) => {
        if (saved === 'light' || saved === 'dark') {
          setThemeModeState(saved);
        }
      })
      .catch(() => {});
  }, []);

  const setThemeMode = useCallback((mode: ParentThemeMode) => {
    setThemeModeState(mode);
    AsyncStorage.setItem(THEME_STORAGE_KEY, mode).catch(() => {});
  }, []);

  const colors = useMemo(() => getParentColors(themeMode), [themeMode]);

  useEffect(() => {
    loadData(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void parentTrackingSocket.connect({
      onConnectionChange: setIsSocketConnected,
      onLocationUpdate: (loc) => {
        setChildrenList((prev) =>
          prev.map((child) => {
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
          })
        );
      },
      onStopArrived: (arrived) => {
        setChildrenList((prev) =>
          prev.map((child) => {
            if (arrived.tripId !== null && child.tripId !== null && child.tripId !== arrived.tripId) {
              return child;
            }
            const nextTripStatus = arrived.nextStopName === null ? 'completed' : child.tripStatus;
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
              progressPercent:
                arrived.nextStopName === null ? 100 : child.progressPercent,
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
          })
        );
      },
      onTripStatusChanged: (statusEv) => {
        setChildrenList((prev) =>
          prev.map((child) => {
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
          })
        );
      },
    });

    return () => {
      parentTrackingSocket.disconnect();
    };
  }, []);

  const selectedChild = useMemo(() => {
    if (childrenList.length === 0) return null;
    return childrenList.find((c) => c.id === selectedChildId) || childrenList[0];
  }, [childrenList, selectedChildId]);

  useEffect(() => {
    if (connectivityOverride === 'offline') {
      parentTrackingSocket.subscribeChild(null);
      return;
    }
    parentTrackingSocket.subscribeChild(selectedChild?.id ?? null);
  }, [selectedChild?.id, connectivityOverride]);

  const effectiveConnectivity: ConnectivityMode = useMemo(() => {
    if (connectivityOverride !== 'auto') return connectivityOverride;
    if (networkOffline) return 'offline';
    return selectedChild?.gpsStatus || PARENT_DEFAULTS.GPS_STATUS;
  }, [connectivityOverride, networkOffline, selectedChild?.gpsStatus]);

  const t = useCallback(
    (key: ParentTranslationKey) => PARENT_TRANSLATIONS[language][key] || PARENT_TRANSLATIONS.en[key],
    [language]
  );

  const unreadAlertsCount = useMemo(
    () => alerts.filter((a) => a.unread).length,
    [alerts]
  );

  const markAlertRead = useCallback((id: string) => {
    setAlerts((prev) => prev.map((item) => (item.id === id ? { ...item, unread: false } : item)));
  }, []);

  const submitLeaveRequest = useCallback(
    (input: LeaveInput) => {
      const child = childrenList.find((c) => c.id === input.childId) || selectedChild;
      const dateLabel =
        input.endDate && input.endDate !== input.startDate
          ? `${input.startDate} → ${input.endDate}`
          : input.startDate;

      const next: TransportRequestItem = {
        id: `req-${Date.now()}`,
        childId: input.childId,
        childName: child?.fullName || 'Student',
        type: 'leave',
        status: 'PENDING',
        tripsAffected: input.tripsAffected,
        dateLabel,
        reason: input.reason.trim(),
        createdAtLabel: 'Just now',
      };
      setRequests((prev) => [next, ...prev]);
    },
    [childrenList, selectedChild]
  );

  const submitPickupDropRequest = useCallback(
    (input: PickupChangeInput) => {
      const child = childrenList.find((c) => c.id === input.childId) || selectedChild;
      const next: TransportRequestItem = {
        id: `req-${Date.now()}`,
        childId: input.childId,
        childName: child?.fullName || 'Student',
        type: 'pickup_change',
        status: 'PENDING',
        tripsAffected: input.tripsAffected,
        dateLabel: input.effectiveDate,
        temporaryStop: input.temporaryStop.trim(),
        authorizedReceiver: input.authorizedReceiver.trim(),
        reason: input.reason.trim(),
        createdAtLabel: 'Just now',
      };
      setRequests((prev) => [next, ...prev]);
    },
    [childrenList, selectedChild]
  );

  const cancelRequest = useCallback((requestId: string) => {
    setRequests((prev) =>
      prev.map((req) =>
        req.id === requestId && req.status === 'PENDING' ? { ...req, status: 'CANCELLED' } : req
      )
    );
  }, []);

  const toggleNotificationPref = useCallback((key: keyof NotificationPreferences) => {
    setNotificationPrefs((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const value: ParentContextValue = {
    language,
    setLanguage,
    t,
    themeMode,
    setThemeMode,
    colors,
    childrenList,
    selectedChild,
    selectedChildId,
    setSelectedChildId,
    connectivityOverride,
    setConnectivityOverride,
    effectiveConnectivity,
    isSocketConnected,
    refreshChildTracking,
    refreshChildTrip,
    alerts,
    unreadAlertsCount,
    markAlertRead,
    attendance,
    requests,
    submitLeaveRequest,
    submitPickupDropRequest,
    cancelRequest,
    emergencyContacts,
    notificationPrefs,
    toggleNotificationPref,
    loading,
    refreshing,
    error,
    refresh: () => loadData(true),
  };

  return <ParentContext.Provider value={value}>{children}</ParentContext.Provider>;
}

export function useParent() {
  const ctx = useContext(ParentContext);
  if (!ctx) {
    throw new Error('useParent must be used inside ParentProvider');
  }
  return ctx;
}
