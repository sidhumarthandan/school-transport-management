import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../../../core/api/apiClient';
import { useAuth } from '../../../store/authStore';
import {
  BackendParentPayload,
  buildEmergencyContacts,
  buildInitialAttendance,
  buildInitialRequests,
  mapBackendAlerts,
  mapBackendChildren,
} from '../data/parentDataMapper';
import { PARENT_TRANSLATIONS, ParentTranslationKey } from '../localization/translations';
import {
  AttendanceHistoryItem,
  ConnectivityMode,
  ConnectivityOverride,
  EmergencyContactItem,
  NotificationPreferences,
  ParentAlertItem,
  ParentChildItem,
  ParentLanguage,
  TransportRequestItem,
  TripsAffected,
} from '../types/parent.types';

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

  childrenList: ParentChildItem[];
  selectedChild: ParentChildItem | null;
  selectedChildId: number | null;
  setSelectedChildId: (id: number) => void;

  connectivityOverride: ConnectivityOverride;
  setConnectivityOverride: (mode: ConnectivityOverride) => void;
  effectiveConnectivity: ConnectivityMode;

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
  const [language, setLanguage] = useState<ParentLanguage>('en');
  const [childrenList, setChildrenList] = useState<ParentChildItem[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<number | null>(null);
  const [connectivityOverride, setConnectivityOverride] = useState<ConnectivityOverride>('auto');
  const [networkOffline, setNetworkOffline] = useState(false);

  const [alerts, setAlerts] = useState<ParentAlertItem[]>([]);
  const [attendance, setAttendance] = useState<AttendanceHistoryItem[]>([]);
  const [requests, setRequests] = useState<TransportRequestItem[]>([]);
  const [emergencyContacts, setEmergencyContacts] = useState<EmergencyContactItem[]>(() =>
    buildEmergencyContacts('')
  );
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPreferences>({
    approachingStop: true,
    boardingDropoff: true,
    delaysEmergencies: true,
    offlineMorningReminder: true,
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(
    async (isRefresh = false) => {
      try {
        setError(null);
        if (isRefresh) setRefreshing(true);
        else setLoading(true);

        const payload = await apiRequest<BackendParentPayload>('/api/home/parent');
        const schoolName = user?.schoolName || 'Greenfield Public School';
        const mappedChildren = mapBackendChildren(payload.children || [], schoolName);

        setNetworkOffline(false);
        setChildrenList(mappedChildren);
        setSelectedChildId((prev) =>
          prev && mappedChildren.some((c) => c.id === prev) ? prev : mappedChildren[0]?.id ?? null
        );
        setAlerts(mapBackendAlerts(payload.alerts || [], mappedChildren));
        setAttendance((prev) => (prev.length > 0 ? prev : buildInitialAttendance(mappedChildren)));
        setRequests((prev) => (prev.length > 0 ? prev : buildInitialRequests(mappedChildren)));
        setEmergencyContacts(buildEmergencyContacts(payload.emergencyPhone));
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to load parent data';
        setError(msg);
        // Keep cached schedule/stops in Offline fallback mode if we already have children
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

  useEffect(() => {
    loadData(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedChild = useMemo(() => {
    if (childrenList.length === 0) return null;
    return childrenList.find((c) => c.id === selectedChildId) || childrenList[0];
  }, [childrenList, selectedChildId]);

  const effectiveConnectivity: ConnectivityMode = useMemo(() => {
    if (connectivityOverride !== 'auto') return connectivityOverride;
    if (networkOffline) return 'offline';
    return selectedChild?.gpsStatus || 'live';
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
    childrenList,
    selectedChild,
    selectedChildId,
    setSelectedChildId,
    connectivityOverride,
    setConnectivityOverride,
    effectiveConnectivity,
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
