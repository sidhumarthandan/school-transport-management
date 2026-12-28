import { createAsyncThunk, createSelector, createSlice } from '@reduxjs/toolkit';
import {
  BackendStopChangeRecord,
  CreateStopChangeInput,
  parentStopChangeApi,
} from '../../services/parentStopChangeApi';
import { TransportRequestItem } from '../../types/parent.types';

export interface ParentStopChangeState {
  stopChangeRequests: TransportRequestItem[];
  loading: boolean;
  submitting: boolean;
  cancellingId: string | null;
  error: string | null;
}

const initialState: ParentStopChangeState = {
  stopChangeRequests: [],
  loading: false,
  submitting: false,
  cancellingId: null,
  error: null,
};

function mapStopChangeRecord(record: BackendStopChangeRecord): TransportRequestItem {
  return {
    id: `pickup-${record.id}`,
    backendId: record.id,
    childId: record.childId,
    childName: record.childName,
    type: 'pickup_change',
    status: record.status,
    tripsAffected: record.tripsAffected,
    dateLabel: record.dateLabel,
    temporaryStop: record.temporaryStop,
    authorizedReceiver: record.authorizedReceiver,
    reason: record.reason,
    adminRemarks: record.adminRemarks || undefined,
    createdAtLabel: record.createdAt,
  };
}

export const fetchStopChangeRequests = createAsyncThunk<
  TransportRequestItem[],
  number | undefined,
  { rejectValue: string }
>('parentStopChange/fetchList', async (childId, { rejectWithValue }) => {
  try {
    const rows = await parentStopChangeApi.listStopChangeRequests(childId);
    return rows.map(mapStopChangeRecord);
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to load stop change requests'
    );
  }
});

export const createStopChangeRequestThunk = createAsyncThunk<
  TransportRequestItem,
  CreateStopChangeInput,
  { rejectValue: string }
>('parentStopChange/create', async (payload, { rejectWithValue }) => {
  try {
    const created = await parentStopChangeApi.createStopChangeRequest(payload);
    return mapStopChangeRecord(created);
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to submit stop change request'
    );
  }
});

export const cancelStopChangeRequestThunk = createAsyncThunk<
  TransportRequestItem,
  { uiId: string; backendId: number },
  { rejectValue: string }
>('parentStopChange/cancel', async ({ backendId }, { rejectWithValue }) => {
  try {
    const updated = await parentStopChangeApi.cancelStopChangeRequest(backendId);
    return mapStopChangeRecord(updated);
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to cancel stop change request'
    );
  }
});

const parentStopChangeSlice = createSlice({
  name: 'parentStopChange',
  initialState,
  reducers: {
    clearStopChangeError(state) {
      state.error = null;
    },
    clearParentStopChange(state) {
      state.stopChangeRequests = [];
      state.loading = false;
      state.submitting = false;
      state.cancellingId = null;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchStopChangeRequests.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchStopChangeRequests.fulfilled, (state, action) => {
        state.loading = false;
        state.stopChangeRequests = action.payload;
        state.error = null;
      })
      .addCase(fetchStopChangeRequests.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? 'Unable to load stop change requests';
      })
      .addCase(createStopChangeRequestThunk.pending, (state) => {
        state.submitting = true;
        state.error = null;
      })
      .addCase(createStopChangeRequestThunk.fulfilled, (state, action) => {
        state.submitting = false;
        state.stopChangeRequests.unshift(action.payload);
        state.error = null;
      })
      .addCase(createStopChangeRequestThunk.rejected, (state, action) => {
        state.submitting = false;
        state.error = action.payload ?? 'Unable to submit stop change request';
      })
      .addCase(cancelStopChangeRequestThunk.pending, (state, action) => {
        state.cancellingId = action.meta.arg.uiId;
        state.error = null;
      })
      .addCase(cancelStopChangeRequestThunk.fulfilled, (state, action) => {
        state.cancellingId = null;
        state.stopChangeRequests = state.stopChangeRequests.map((item) =>
          item.backendId === action.payload.backendId ? action.payload : item
        );
      })
      .addCase(cancelStopChangeRequestThunk.rejected, (state, action) => {
        state.cancellingId = null;
        state.error = action.payload ?? 'Unable to cancel stop change request';
      });
  },
});

export const { clearStopChangeError, clearParentStopChange } =
  parentStopChangeSlice.actions;

export const selectStopChangeRequests = (state: {
  parentStopChange: ParentStopChangeState;
}) => state.parentStopChange.stopChangeRequests;

export const selectStopChangeMeta = createSelector(
  [
    (state: { parentStopChange: ParentStopChangeState }) =>
      state.parentStopChange.loading,
    (state: { parentStopChange: ParentStopChangeState }) =>
      state.parentStopChange.submitting,
    (state: { parentStopChange: ParentStopChangeState }) =>
      state.parentStopChange.cancellingId,
    (state: { parentStopChange: ParentStopChangeState }) =>
      state.parentStopChange.error,
  ],
  (loading, submitting, cancellingId, error) => ({
    loading,
    submitting,
    cancellingId,
    error,
  })
);

export default parentStopChangeSlice.reducer;
