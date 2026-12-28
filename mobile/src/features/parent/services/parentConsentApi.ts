import { apiRequest } from '../../../core/api/apiClient';
import { ApiSuccessEnvelope, unwrapApiEnvelope } from '../../../core/api/unwrapApiEnvelope';
import { API_ENDPOINTS } from '../../../core/constants/apiEndpoints';
import { DpdpConsentState } from '../types/parent.types';

export interface AcceptConsentInput {
  allowLiveTracking: true;
  allowAttendanceAlerts: boolean;
  allowNotifications: boolean;
  consentVersion?: string;
}

export const parentConsentApi = {
  async getConsent(): Promise<DpdpConsentState> {
    const res = await apiRequest<ApiSuccessEnvelope<DpdpConsentState> | DpdpConsentState>(
      API_ENDPOINTS.PARENT.CONSENT
    );
    return unwrapApiEnvelope(res);
  },

  async acceptConsent(payload: AcceptConsentInput): Promise<DpdpConsentState> {
    const res = await apiRequest<ApiSuccessEnvelope<DpdpConsentState> | DpdpConsentState>(
      API_ENDPOINTS.PARENT.CONSENT_ACCEPT,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return unwrapApiEnvelope(res);
  },

  async withdrawConsent(reason?: string): Promise<DpdpConsentState> {
    const res = await apiRequest<ApiSuccessEnvelope<DpdpConsentState> | DpdpConsentState>(
      API_ENDPOINTS.PARENT.CONSENT_WITHDRAW,
      {
        method: 'POST',
        body: JSON.stringify(reason ? { reason } : {}),
      }
    );
    return unwrapApiEnvelope(res);
  },
};
