import { apiRequest } from '../../../core/api/apiClient';
import { ApiSuccessEnvelope, unwrapApiEnvelope } from '../../../core/api/unwrapApiEnvelope';
import { API_ENDPOINTS } from '../../../core/constants/apiEndpoints';
import { BackendParentPayload } from '../data/parentDataMapper';

export const parentHomeApi = {
  async getParentHome(): Promise<BackendParentPayload> {
    const res = await apiRequest<
      ApiSuccessEnvelope<BackendParentPayload> | BackendParentPayload
    >(API_ENDPOINTS.HOME.PARENT);
    return unwrapApiEnvelope(res);
  },
};
