import { Response } from 'express';
import { HTTP_STATUS } from '../constants/api.constants';

export interface ApiSuccessResponse<T> {
  success: true;
  message: string;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  error?: string;
}

/**
 * Sends a standardized dynamic success JSON response.
 */
export function sendSuccess<T>(
  res: Response,
  data: T,
  message: string,
  statusCode: number = HTTP_STATUS.OK
): void {
  const body: ApiSuccessResponse<T> = {
    success: true,
    message,
    data,
  };
  res.status(statusCode).json(body);
}

/**
 * Sends a standardized dynamic error JSON response and logs server errors.
 */
export function sendError(
  res: Response,
  message: string,
  statusCode: number = HTTP_STATUS.INTERNAL_SERVER_ERROR,
  error?: unknown
): void {
  if (error !== undefined) {
    console.error(`${message}:`, error);
  }

  const body: ApiErrorResponse = {
    success: false,
    message,
    ...(process.env.NODE_ENV !== 'production' && error instanceof Error
      ? { error: error.message }
      : {}),
  };
  res.status(statusCode).json(body);
}
