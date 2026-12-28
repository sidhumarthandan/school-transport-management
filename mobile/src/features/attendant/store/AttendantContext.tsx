import React, { createContext, useCallback, useContext, useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { useAuth } from '../../../store/authStore';
import {
  AssignedTrip,
  AttendanceSummary,
  AttendantRequestsSummary,
  AttendantStudent,
  AttendantTransportRequest,
  BoardingStatus,
  RouteStop,
  SosIncident,
  TripSessionType,
} from '../types/attendant.types';
import {
  bulkAttendanceThunk,
  clearAttendantState,
  createSosThunk,
  fetchAttendantDashboard,
  fetchAttendantRequestsThunk,
  resolveSosThunk,
  selectAttendantState,
  updateStudentAttendanceThunk,
} from './slices/attendantSlice';

interface AttendantContextValue {
  tripType: TripSessionType;
  assignedTrip: AssignedTrip | null;
  stops: RouteStop[];
  students: AttendantStudent[];
  summary: AttendanceSummary;
  incidents: SosIncident[];
  requests: AttendantTransportRequest[];
  requestsSummary: AttendantRequestsSummary;
  requestsLoading: boolean;
  emergencyPhone: string;
  loading: boolean;
  refreshing: boolean;
  mutatingId: number | null;
  error: string | null;
  switchTripType: (nextType: TripSessionType) => Promise<void>;
  refresh: () => Promise<void>;
  refreshRequests: () => Promise<void>;
  markStudentStatus: (
    studentId: number,
    status: BoardingStatus,
    absentReason?: string,
    extra?: { dropStopName?: string; receiverName?: string }
  ) => Promise<void>;
  boardAllAtStop: (stopId: number) => Promise<string>;
  boardAllPending: () => Promise<string>;
  deboardAllBoarded: () => Promise<string>;
  sendSos: (payload: {
    title: string;
    description?: string;
    severity?: 'sos' | 'high' | 'medium';
  }) => Promise<string>;
  resolveSos: (incidentId: number) => Promise<void>;
}

const AttendantContext = createContext<AttendantContextValue | undefined>(undefined);

async function unwrapOrThrowError<T>(promise: Promise<T>, fallback: string): Promise<T> {
  try {
    return await promise;
  } catch (err) {
    if (err instanceof Error) throw err;
    throw new Error(typeof err === 'string' && err.trim() ? err : fallback);
  }
}

export function AttendantProvider({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const state = useAppSelector(selectAttendantState);

  useEffect(() => {
    if (!user?.id) {
      dispatch(clearAttendantState());
      return;
    }

    void dispatch(fetchAttendantDashboard({ isRefresh: false }));
    void dispatch(fetchAttendantRequestsThunk());

    return () => {
      dispatch(clearAttendantState());
    };
  }, [dispatch, user?.id]);

  const refresh = useCallback(async () => {
    await Promise.all([
      dispatch(fetchAttendantDashboard({ isRefresh: true, tripType: state.tripType })),
      dispatch(fetchAttendantRequestsThunk()),
    ]);
  }, [dispatch, state.tripType]);

  const switchTripType = useCallback(
    async (nextType: TripSessionType) => {
      await dispatch(fetchAttendantDashboard({ isRefresh: true, tripType: nextType }));
    },
    [dispatch]
  );

  const refreshRequests = useCallback(async () => {
    await dispatch(fetchAttendantRequestsThunk());
  }, [dispatch]);

  const markStudentStatus = useCallback(
    async (
      studentId: number,
      status: BoardingStatus,
      absentReason?: string,
      extra?: { dropStopName?: string; receiverName?: string }
    ) => {
      await unwrapOrThrowError(
        dispatch(
          updateStudentAttendanceThunk({
            studentId,
            status,
            absentReason,
            tripType: state.tripType,
            dropStopName: extra?.dropStopName,
            receiverName: extra?.receiverName,
          })
        ).unwrap(),
        'Unable to update student attendance'
      );
    },
    [dispatch, state.tripType]
  );

  const boardAllAtStop = useCallback(
    async (stopId: number) => {
      const res = await unwrapOrThrowError(
        dispatch(
          bulkAttendanceThunk({ action: 'board_stop', stopId, tripType: state.tripType })
        ).unwrap(),
        'Unable to board students at stop'
      );
      return res.message;
    },
    [dispatch, state.tripType]
  );

  const boardAllPending = useCallback(async () => {
    const res = await unwrapOrThrowError(
      dispatch(
        bulkAttendanceThunk({ action: 'board_all', tripType: state.tripType })
      ).unwrap(),
      'Unable to board pending students'
    );
    return res.message;
  }, [dispatch, state.tripType]);

  const deboardAllBoarded = useCallback(async () => {
    const res = await unwrapOrThrowError(
      dispatch(
        bulkAttendanceThunk({ action: 'drop_all', tripType: state.tripType })
      ).unwrap(),
      'Unable to deboard students'
    );
    return res.message;
  }, [dispatch, state.tripType]);

  const sendSos = useCallback(
    async (payload: {
      title: string;
      description?: string;
      severity?: 'sos' | 'high' | 'medium';
    }) => {
      const res = await unwrapOrThrowError(
        dispatch(
          createSosThunk({
            ...payload,
            tripId: state.assignedTrip?.id,
            busCode: state.assignedTrip?.busCode,
          })
        ).unwrap(),
        'Unable to send SOS alert'
      );
      return res.message;
    },
    [dispatch, state.assignedTrip?.id, state.assignedTrip?.busCode]
  );

  const resolveSos = useCallback(
    async (incidentId: number) => {
      await unwrapOrThrowError(
        dispatch(resolveSosThunk(incidentId)).unwrap(),
        'Unable to resolve SOS alert'
      );
    },
    [dispatch]
  );

  return (
    <AttendantContext.Provider
      value={{
        tripType: state.tripType,
        assignedTrip: state.assignedTrip,
        stops: state.stops,
        students: state.students,
        summary: state.summary,
        incidents: state.incidents,
        requests: state.requests,
        requestsSummary: state.requestsSummary,
        requestsLoading: state.requestsLoading,
        emergencyPhone: state.emergencyPhone,
        loading: state.loading,
        refreshing: state.refreshing,
        mutatingId: state.mutatingId,
        error: state.error,
        switchTripType,
        refresh,
        refreshRequests,
        markStudentStatus,
        boardAllAtStop,
        boardAllPending,
        deboardAllBoarded,
        sendSos,
        resolveSos,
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
