import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  AcceptConsentInput,
  parentConsentApi,
} from '../../services/parentConsentApi';
import { DpdpConsentState } from '../../types/parent.types';

const getConsentCacheKey = (userId?: number) =>
  `school_transport_dpdp_consent_${userId ?? 'default'}`;

export interface ParentConsentSliceState {
  consent: DpdpConsentState | null;
  loading: boolean;
  submitting: boolean;
  error: string | null;
}

const initialState: ParentConsentSliceState = {
  consent: null,
  loading: true,
  submitting: false,
  error: null,
};

export const fetchDpdpConsent = createAsyncThunk<
  DpdpConsentState,
  number | undefined,
  { rejectValue: string }
>('parentConsent/fetch', async (userId, { rejectWithValue }) => {
  try {
    const consentState = await parentConsentApi.getConsent();
    if (!consentState.requiresConsent) {
      await AsyncStorage.setItem(
        getConsentCacheKey(userId),
        JSON.stringify(consentState)
      ).catch(() => {});
    } else {
      await AsyncStorage.removeItem(getConsentCacheKey(userId)).catch(() => {});
    }
    return consentState;
  } catch (err) {
    try {
      const cachedRaw = await AsyncStorage.getItem(getConsentCacheKey(userId));
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw) as DpdpConsentState;
        if (!cached.requiresConsent) {
          return cached;
        }
      }
    } catch {
      // Ignore corrupted offline cache
    }
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to check parental consent'
    );
  }
});

export const acceptDpdpConsentThunk = createAsyncThunk<
  DpdpConsentState,
  { userId?: number; payload: AcceptConsentInput },
  { rejectValue: string }
>('parentConsent/accept', async ({ userId, payload }, { rejectWithValue }) => {
  try {
    const updated = await parentConsentApi.acceptConsent(payload);
    await AsyncStorage.setItem(
      getConsentCacheKey(userId),
      JSON.stringify(updated)
    ).catch(() => {});
    return updated;
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to save consent'
    );
  }
});

export const withdrawDpdpConsentThunk = createAsyncThunk<
  DpdpConsentState,
  { userId?: number; reason?: string },
  { rejectValue: string }
>('parentConsent/withdraw', async ({ userId, reason }, { rejectWithValue }) => {
  try {
    const updated = await parentConsentApi.withdrawConsent(reason);
    await AsyncStorage.removeItem(getConsentCacheKey(userId)).catch(() => {});
    return updated;
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to withdraw consent'
    );
  }
});

const parentConsentSlice = createSlice({
  name: 'parentConsent',
  initialState,
  reducers: {
    resetConsentState() {
      return initialState;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchDpdpConsent.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchDpdpConsent.fulfilled, (state, action) => {
        state.loading = false;
        state.consent = action.payload;
        state.error = null;
      })
      .addCase(fetchDpdpConsent.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? 'Unable to check parental consent';
      })
      .addCase(acceptDpdpConsentThunk.pending, (state) => {
        state.submitting = true;
        state.error = null;
      })
      .addCase(acceptDpdpConsentThunk.fulfilled, (state, action) => {
        state.submitting = false;
        state.consent = action.payload;
        state.error = null;
      })
      .addCase(acceptDpdpConsentThunk.rejected, (state, action) => {
        state.submitting = false;
        state.error = action.payload ?? 'Unable to save consent';
      })
      .addCase(withdrawDpdpConsentThunk.pending, (state) => {
        state.submitting = true;
        state.error = null;
      })
      .addCase(withdrawDpdpConsentThunk.fulfilled, (state, action) => {
        state.submitting = false;
        state.consent = action.payload;
        state.error = null;
      })
      .addCase(withdrawDpdpConsentThunk.rejected, (state, action) => {
        state.submitting = false;
        state.error = action.payload ?? 'Unable to withdraw consent';
      });
  },
});

export const { resetConsentState } = parentConsentSlice.actions;

export const selectConsentState = (state: {
  parentConsent: ParentConsentSliceState;
}) => state.parentConsent.consent;

export const selectConsentLoading = (state: {
  parentConsent: ParentConsentSliceState;
}) => state.parentConsent.loading;

export const selectConsentSubmitting = (state: {
  parentConsent: ParentConsentSliceState;
}) => state.parentConsent.submitting;

export const selectConsentError = (state: {
  parentConsent: ParentConsentSliceState;
}) => state.parentConsent.error;

export default parentConsentSlice.reducer;
