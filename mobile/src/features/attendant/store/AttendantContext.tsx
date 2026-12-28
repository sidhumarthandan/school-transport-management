import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { attendantApi } from '../services/attendantApi';
import {
  AssignedTrip,
  AttendanceSummary,
  AttendantStudent,
  BoardingStatus,
  EmergencyContact,
  RouteStop,
  SosIncident,
} from '../types/attendant.types';

interface AttendantContextValue {
  assignedTrip: AssignedTrip | null;
  stops: RouteStop[];
  students: AttendantStudent[];
  summary: AttendanceSummary;
  incidents: SosIncident[];
  emergencyPhone: string;
  emergencyContacts: EmergencyContact[];
  loading: boolean;
  refreshing: boolean;
  mutatingId: number | null;
  error: string | null;
  refresh: () => Promise<void>;
  markStudentStatus: (
    studentId: number,
    status: BoardingStatus,
    absentReason?: string
  ) => Promise<void>;
  boardAllAtStop: (stopId: number) => Promise<string>;
  deboardAllBoarded: () => Promise<string>;
  sendSos: (payload: {
    title: string;
    description?: string;
    severity?: 'sos' | 'high' | 'medium';
  }) => Promise<string>;
  resolveSos: (incidentId: number) => Promise<void>;
  deleteSos: (incidentId: number) => Promise<void>;
}

const EMPTY_SUMMARY: AttendanceSummary = {
  total: 0,
  boarded: 0,
  pending: 0,
  dropped: 0,
  absent: 0,
};

const AttendantContext = createContext<AttendantContextValue | undefined>(undefined);

export function AttendantProvider({ children }: { children: React.ReactNode }) {
  const [assignedTrip, setAssignedTrip] = useState<AssignedTrip | null>(null);
  const [stops, setStops] = useState<RouteStop[]>([]);
  const [students, setStudents] = useState<AttendantStudent[]>([]);
  const [summary, setSummary] = useState<AttendanceSummary>(EMPTY_SUMMARY);
  const [incidents, setIncidents] = useState<SosIncident[]>([]);
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [emergencyContacts, setEmergencyContacts] = useState<EmergencyContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [mutatingId, setMutatingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async (isRefresh = false) => {
    try {
      setError(null);
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      const data = await attendantApi.getDashboard();
      setAssignedTrip(data.assignedTrip);
      setStops(data.stops);
      setStudents(data.students);
      setSummary(data.summary);
      setIncidents(data.incidents);
      setEmergencyPhone(data.emergencyPhone);
      setEmergencyContacts(data.emergencyContacts || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load attendant data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(false);
  }, [loadDashboard]);

  const markStudentStatus = useCallback(
    async (studentId: number, status: BoardingStatus, absentReason?: string) => {
      try {
        setMutatingId(studentId);
        setError(null);
        const res = await attendantApi.updateStudentAttendance(studentId, status, absentReason);
        if (res.student) {
          setStudents((prev) => prev.map((s) => (s.id === studentId ? res.student! : s)));
        }
        setSummary(res.summary);
      } finally {
        setMutatingId(null);
      }
    },
    []
  );

  const boardAllAtStop = useCallback(async (stopId: number) => {
    const res = await attendantApi.bulkAttendance('board_stop', stopId);
    setStudents(res.students);
    setSummary(res.summary);
    return res.message;
  }, []);

  const deboardAllBoarded = useCallback(async () => {
    const res = await attendantApi.bulkAttendance('drop_all');
    setStudents(res.students);
    setSummary(res.summary);
    return res.message;
  }, []);

  const sendSos = useCallback(
    async (payload: {
      title: string;
      description?: string;
      severity?: 'sos' | 'high' | 'medium';
    }) => {
      const res = await attendantApi.createSos({
        ...payload,
        tripId: assignedTrip?.id,
        busCode: assignedTrip?.busCode,
      });
      setIncidents((prev) => [res.incident, ...prev]);
      return res.message;
    },
    [assignedTrip]
  );

  const resolveSos = useCallback(async (incidentId: number) => {
    await attendantApi.resolveSos(incidentId);
    setIncidents((prev) =>
      prev.map((item) => (item.id === incidentId ? { ...item, status: 'resolved' } : item))
    );
  }, []);

  const deleteSos = useCallback(async (incidentId: number) => {
    await attendantApi.deleteSos(incidentId);
    setIncidents((prev) => prev.filter((item) => item.id !== incidentId));
  }, []);

  return (
    <AttendantContext.Provider
      value={{
        assignedTrip,
        stops,
        students,
        summary,
        incidents,
        emergencyPhone,
        emergencyContacts,
        loading,
        refreshing,
        mutatingId,
        error,
        refresh: () => loadDashboard(true),
        markStudentStatus,
        boardAllAtStop,
        deboardAllBoarded,
        sendSos,
        resolveSos,
        deleteSos,
      }}
    >
      {children}
    </AttendantContext.Provider>
  );
}

export function useAttendant() {
  const ctx = useContext(AttendantContext);
  if (!ctx) {
    throw new Error('useAttendant must be used inside AttendantProvider');
  }
  return ctx;
}
