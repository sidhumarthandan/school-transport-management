export interface ApiSuccessEnvelope<T> {
  success: true;
  message: string;
  data: T;
}

export interface ApiErrorEnvelope {
  success: false;
  statusCode: number;
  message: string;
  code?: string;
  error?: string;
}

export function buildApiSuccess<T>(data: T, message: string): ApiSuccessEnvelope<T> {
  return {
    success: true,
    message,
    data,
  };
}

export function buildApiError(
  statusCode: number,
  message: string,
  options?: { code?: string; error?: string }
): ApiErrorEnvelope {
  return {
    success: false,
    statusCode,
    message,
    ...(options?.code ? { code: options.code } : {}),
    ...(options?.error ? { error: options.error } : {}),
  };
}
