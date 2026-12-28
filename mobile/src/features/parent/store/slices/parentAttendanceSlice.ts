import { createAsyncThunk, createSelector, createSlice } from '@reduxjs/toolkit';
import { parentAttendanceApi } from '../../services/parentAttendanceApi';
import { AttendanceHistoryItem, AttendanceSummary } from '../../types/parent.types';

export interface ParentAttendanceState {
  records: AttendanceHistoryItem[];
  summary: AttendanceSummary;
  loading: boolean;
  error: string | null;
}

const EMPTY_SUMMARY: AttendanceSummary = {
  total: 0,
  boarded: 0,
  dropped: 0,
  absent: 0,
  pending: 0,
};

const initialState: ParentAttendanceState = {
  records: [],
  summary: EMPTY_SUMMARY,
  loading: false,
  error: null,
};

export const fetchParentAttendance = createAsyncThunk<
  { records: AttendanceHistoryItem[]; summary: AttendanceSummary },
  { childId?: number; direction?: 'all' | 'pickup' | 'dropoff' } | undefined,
  { rejectValue: string }
>('parentAttendance/fetchHistory', async (params, { rejectWithValue }) => {
  try {
    return await parentAttendanceApi.getAttendanceHistory(params);
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to load attendance history'
    );
  }
});

const parentAttendanceSlice = createSlice({
  name: 'parentAttendance',
  initialState,
  reducers: {
    clearParentAttendance(state) {
      state.records = [];
      state.summary = EMPTY_SUMMARY;
      state.loading = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchParentAttendance.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchParentAttendance.fulfilled, (state, action) => {
        state.loading = false;
        state.records = action.payload.records || [];
        state.summary = action.payload.summary || EMPTY_SUMMARY;
        state.error = null;
      })
      .addCase(fetchParentAttendance.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? 'Unable to load attendance history';
      });
  },
});

export const { clearParentAttendance } = parentAttendanceSlice.actions;

export const selectAttendanceHistory = (state: {
  parentAttendance: ParentAttendanceState;
}) => state.parentAttendance.records;

export const selectAttendanceSummary = (state: {
  parentAttendance: ParentAttendanceState;
}) => state.parentAttendance.summary;

export const selectAttendanceMeta = createSelector(
  [
    (state: { parentAttendance: ParentAttendanceState }) =>
      state.parentAttendance.loading,
    (state: { parentAttendance: ParentAttendanceState }) =>
      state.parentAttendance.error,
  ],
  (loading, error) => ({ loading, error })
);

export default parentAttendanceSlice.reducer;
