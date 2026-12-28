export interface ApiSuccessEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export function unwrapApiEnvelope<T>(response: ApiSuccessEnvelope<T> | T): T {
  if (response && typeof response === 'object' && 'data' in response) {
    return response.data;
  }
  return response;
}
