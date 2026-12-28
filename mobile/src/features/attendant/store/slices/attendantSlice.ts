import { createAsyncThunk, createSelector, createSlice } from '@reduxjs/toolkit';
import { attendantApi } from '../../services/attendantApi';
import {
  AssignedTrip,
  AttendanceSummary,
  AttendantRequestsResponse,
  AttendantRequestsSummary,
  AttendantStudent,
  AttendantTransportRequest,
  BoardingStatus,
  RouteStop,
  SosIncident,
  StaffDashboardResponse,
} from '../../types/attendant.types';

export interface AttendantState {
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
}

const EMPTY_SUMMARY: AttendanceSummary = {
  total: 0,
  boarded: 0,
  pending: 0,
  dropped: 0,
  absent: 0,
};

const EMPTY_REQUESTS_SUMMARY: AttendantRequestsSummary = {
  total: 0,
  todayCount: 0,
  leaveCount: 0,
  stopChangeCount: 0,
  approvedCount: 0,
  pendingCount: 0,
};

const initialState: AttendantState = {
  assignedTrip: null,
  stops: [],
  students: [],
  summary: EMPTY_SUMMARY,
  incidents: [],
  requests: [],
  requestsSummary: EMPTY_REQUESTS_SUMMARY,
  requestsLoading: false,
  emergencyPhone: '',
  loading: true,
  refreshing: false,
  mutatingId: null,
  error: null,
};

export const fetchAttendantDashboard = createAsyncThunk<
  StaffDashboardResponse,
  { isRefresh?: boolean } | undefined,
  { rejectValue: string }
>('attendant/fetchDashboard', async (_, { rejectWithValue }) => {
  try {
    return await attendantApi.getDashboard();
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to load attendant data'
    );
  }
});

export const fetchAttendantRequestsThunk = createAsyncThunk<
  AttendantRequestsResponse,
  void,
  { rejectValue: string }
>('attendant/fetchRequests', async (_, { rejectWithValue }) => {
  try {
    return await attendantApi.getRequests();
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to load leave & stop-change requests'
    );
  }
});

export const updateStudentAttendanceThunk = createAsyncThunk<
  {
    studentId: number;
    student: AttendantStudent | null;
    summary: AttendanceSummary;
    message: string;
  },
  { studentId: number; status: BoardingStatus; absentReason?: string },
  { rejectValue: string }
>(
  'attendant/updateStudentAttendance',
  async ({ studentId, status, absentReason }, { rejectWithValue }) => {
    try {
      const res = await attendantApi.updateStudentAttendance(
        studentId,
        status,
        absentReason
      );
      return {
        studentId,
        student: res.student,
        summary: res.summary,
        message: res.message,
      };
    } catch (err) {
      return rejectWithValue(
        err instanceof Error ? err.message : 'Unable to update student attendance'
      );
    }
  }
);

export const bulkAttendanceThunk = createAsyncThunk<
  {
    message: string;
    updatedCount: number;
    students: AttendantStudent[];
    summary: AttendanceSummary;
  },
  { action: 'board_stop' | 'drop_all'; stopId?: number },
  { rejectValue: string }
>('attendant/bulkAttendance', async ({ action, stopId }, { rejectWithValue }) => {
  try {
    return await attendantApi.bulkAttendance(action, stopId);
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to perform bulk attendance update'
    );
  }
});

export const fetchSosListThunk = createAsyncThunk<
  SosIncident[],
  void,
  { rejectValue: string }
>('attendant/fetchSosList', async (_, { rejectWithValue }) => {
  try {
    const res = await attendantApi.listSos();
    return res.incidents || [];
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to load SOS incidents'
    );
  }
});

export const createSosThunk = createAsyncThunk<
  { message: string; incident: SosIncident },
  {
    title: string;
    description?: string;
    severity?: 'sos' | 'high' | 'medium';
    tripId?: number;
    busCode?: string;
  },
  { rejectValue: string }
>('attendant/createSos', async (payload, { rejectWithValue }) => {
  try {
    return await attendantApi.createSos(payload);
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to send SOS alert'
    );
  }
});

export const resolveSosThunk = createAsyncThunk<
  { incidentId: number; message: string },
  number,
  { rejectValue: string }
>('attendant/resolveSos', async (incidentId, { rejectWithValue }) => {
  try {
    const res = await attendantApi.resolveSos(incidentId);
    return { incidentId, message: res.message };
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to resolve SOS alert'
    );
  }
});

const attendantSlice = createSlice({
  name: 'attendant',
  initialState,
  reducers: {
    clearAttendantError(state) {
      state.error = null;
    },
    clearAttendantState() {
      return initialState;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAttendantDashboard.pending, (state, action) => {
        state.error = null;
        if (action.meta.arg?.isRefresh) {
          state.refreshing = true;
        } else {
          state.loading = true;
        }
      })
      .addCase(fetchAttendantDashboard.fulfilled, (state, action) => {
        state.loading = false;
        state.refreshing = false;
        state.error = null;
        state.assignedTrip = action.payload.assignedTrip;
        state.stops = action.payload.stops;
        state.students = action.payload.students;
        state.summary = action.payload.summary;
        state.incidents = action.payload.incidents;
        state.emergencyPhone = action.payload.emergencyPhone;
      })
      .addCase(fetchAttendantDashboard.rejected, (state, action) => {
        state.loading = false;
        state.refreshing = false;
        state.error = action.payload ?? 'Unable to load attendant data';
      })
      .addCase(fetchAttendantRequestsThunk.pending, (state) => {
        state.requestsLoading = true;
      })
      .addCase(fetchAttendantRequestsThunk.fulfilled, (state, action) => {
        state.requestsLoading = false;
        state.requests = action.payload.requests;
        state.requestsSummary = action.payload.summary;
      })
      .addCase(fetchAttendantRequestsThunk.rejected, (state, action) => {
        state.requestsLoading = false;
        state.error =
          action.payload ?? 'Unable to load leave & stop-change requests';
      })
      .addCase(updateStudentAttendanceThunk.pending, (state, action) => {
        state.mutatingId = action.meta.arg.studentId;
        state.error = null;
      })
      .addCase(updateStudentAttendanceThunk.fulfilled, (state, action) => {
        state.mutatingId = null;
        if (action.payload.student) {
          state.students = state.students.map((s) =>
            s.id === action.payload.studentId ? action.payload.student! : s
          );
        }
        state.summary = action.payload.summary;
      })
      .addCase(updateStudentAttendanceThunk.rejected, (state, action) => {
        state.mutatingId = null;
        state.error = action.payload ?? 'Unable to update student attendance';
      })
      .addCase(bulkAttendanceThunk.pending, (state) => {
        state.error = null;
      })
      .addCase(bulkAttendanceThunk.fulfilled, (state, action) => {
        state.students = action.payload.students;
        state.summary = action.payload.summary;
      })
      .addCase(bulkAttendanceThunk.rejected, (state, action) => {
        state.error = action.payload ?? 'Unable to perform bulk attendance update';
      })
      .addCase(fetchSosListThunk.fulfilled, (state, action) => {
        state.incidents = action.payload;
      })
      .addCase(fetchSosListThunk.rejected, (state, action) => {
        state.error = action.payload ?? 'Unable to load SOS incidents';
      })
      .addCase(createSosThunk.pending, (state) => {
        state.error = null;
      })
      .addCase(createSosThunk.fulfilled, (state, action) => {
        state.incidents.unshift(action.payload.incident);
      })
      .addCase(createSosThunk.rejected, (state, action) => {
        state.error = action.payload ?? 'Unable to send SOS alert';
      })
      .addCase(resolveSosThunk.pending, (state) => {
        state.error = null;
      })
      .addCase(resolveSosThunk.fulfilled, (state, action) => {
        state.incidents = state.incidents.map((item) =>
          item.id === action.payload.incidentId
            ? { ...item, status: 'resolved' }
            : item
        );
      })
      .addCase(resolveSosThunk.rejected, (state, action) => {
        state.error = action.payload ?? 'Unable to resolve SOS alert';
      });
  },
});

export const { clearAttendantError, clearAttendantState } = attendantSlice.actions;

export const selectAttendantState = (state: { attendant: AttendantState }) =>
  state.attendant;

export const selectOpenSosCount = createSelector(
  [(state: { attendant: AttendantState }) => state.attendant.incidents],
  (incidents) => incidents.filter((item) => item.status === 'open').length
);

export default attendantSlice.reducer;

