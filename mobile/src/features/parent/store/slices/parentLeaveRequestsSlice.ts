import { createAsyncThunk, createSelector, createSlice } from '@reduxjs/toolkit';
import { getTodayLocalIsoDate } from '../../constants/parentConstants';
import {
  BackendLeaveRequestRecord,
  CreateLeaveRequestInput,
  parentLeaveRequestsApi,
} from '../../services/parentLeaveRequestsApi';
import { TransportRequestItem } from '../../types/parent.types';
import { selectSelectedChild } from './parentTrackingSlice';

export interface ParentLeaveRequestsState {
  leaveRequests: TransportRequestItem[];
  loading: boolean;
  submitting: boolean;
  cancellingId: string | null;
  error: string | null;
}

const initialState: ParentLeaveRequestsState = {
  leaveRequests: [],
  loading: false,
  submitting: false,
  cancellingId: null,
  error: null,
};

function mapLeaveRecord(record: BackendLeaveRequestRecord): TransportRequestItem {
  return {
    id: `leave-${record.id}`,
    backendId: record.id,
    childId: record.childId,
    childName: record.childName,
    type: 'leave',
    status: record.status,
    tripsAffected: record.tripsAffected,
    dateLabel: record.dateLabel,
    startDate: record.startDate,
    endDate: record.endDate,
    reason: record.reason,
    adminRemarks: record.adminRemarks || undefined,
    createdAtLabel: record.createdAt,
  };
}

export const fetchLeaveRequests = createAsyncThunk<
  TransportRequestItem[],
  number | undefined,
  { rejectValue: string }
>('parentLeaveRequests/fetchList', async (childId, { rejectWithValue }) => {
  try {
    const rows = await parentLeaveRequestsApi.listLeaveRequests(childId);
    return rows.map(mapLeaveRecord);
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to load leave requests'
    );
  }
});

export const createLeaveRequestThunk = createAsyncThunk<
  TransportRequestItem,
  CreateLeaveRequestInput,
  { rejectValue: string }
>('parentLeaveRequests/create', async (payload, { rejectWithValue }) => {
  try {
    const created = await parentLeaveRequestsApi.createLeaveRequest(payload);
    return mapLeaveRecord(created);
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to submit leave request'
    );
  }
});

export const cancelLeaveRequestThunk = createAsyncThunk<
  TransportRequestItem,
  { uiId: string; backendId: number },
  { rejectValue: string }
>('parentLeaveRequests/cancel', async ({ backendId }, { rejectWithValue }) => {
  try {
    const updated = await parentLeaveRequestsApi.cancelLeaveRequest(backendId);
    return mapLeaveRecord(updated);
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to cancel leave request'
    );
  }
});

const parentLeaveRequestsSlice = createSlice({
  name: 'parentLeaveRequests',
  initialState,
  reducers: {
    clearLeaveRequestsError(state) {
      state.error = null;
    },
    clearParentRequests(state) {
      state.leaveRequests = [];
      state.error = null;
      state.loading = false;
      state.submitting = false;
      state.cancellingId = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchLeaveRequests.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchLeaveRequests.fulfilled, (state, action) => {
        state.loading = false;
        state.leaveRequests = action.payload;
        state.error = null;
      })
      .addCase(fetchLeaveRequests.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? 'Unable to load leave requests';
      })
      .addCase(createLeaveRequestThunk.pending, (state) => {
        state.submitting = true;
        state.error = null;
      })
      .addCase(createLeaveRequestThunk.fulfilled, (state, action) => {
        state.submitting = false;
        state.leaveRequests.unshift(action.payload);
        state.error = null;
      })
      .addCase(createLeaveRequestThunk.rejected, (state, action) => {
        state.submitting = false;
        state.error = action.payload ?? 'Unable to submit leave request';
      })
      .addCase(cancelLeaveRequestThunk.pending, (state, action) => {
        state.cancellingId = action.meta.arg.uiId;
        state.error = null;
      })
      .addCase(cancelLeaveRequestThunk.fulfilled, (state, action) => {
        state.cancellingId = null;
        state.leaveRequests = state.leaveRequests.map((item) =>
          item.backendId === action.payload.backendId ? action.payload : item
        );
      })
      .addCase(cancelLeaveRequestThunk.rejected, (state, action) => {
        state.cancellingId = null;
        state.error = action.payload ?? 'Unable to cancel leave request';
      });
  },
});

export const { clearLeaveRequestsError, clearParentRequests } =
  parentLeaveRequestsSlice.actions;

export const selectLeaveRequests = (state: {
  parentLeaveRequests: ParentLeaveRequestsState;
}) => state.parentLeaveRequests.leaveRequests;

export const selectLeaveRequestsMeta = createSelector(
  [
    (state: { parentLeaveRequests: ParentLeaveRequestsState }) =>
      state.parentLeaveRequests.loading,
    (state: { parentLeaveRequests: ParentLeaveRequestsState }) =>
      state.parentLeaveRequests.submitting,
    (state: { parentLeaveRequests: ParentLeaveRequestsState }) =>
      state.parentLeaveRequests.cancellingId,
    (state: { parentLeaveRequests: ParentLeaveRequestsState }) =>
      state.parentLeaveRequests.error,
  ],
  (loading, submitting, cancellingId, error) => ({
    loading,
    submitting,
    cancellingId,
    error,
  })
);

export const selectTodayConfirmedLeaveForSelectedChild = createSelector(
  [selectLeaveRequests, selectSelectedChild],
  (requests, selectedChild) => {
    if (!selectedChild) return null;
    const todayIso = getTodayLocalIsoDate();
    return (
      requests.find((req) => {
        if (req.type !== 'leave' || req.childId !== selectedChild.id) return false;
        if (req.status !== 'CONFIRMED' && req.status !== 'APPROVED') return false;
        if (!req.startDate || !req.endDate) return false;
        return req.startDate <= todayIso && req.endDate >= todayIso;
      }) ?? null
    );
  }
);

export default parentLeaveRequestsSlice.reducer;
