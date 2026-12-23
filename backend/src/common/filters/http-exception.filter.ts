import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { API_MESSAGES } from '../constants/api.constants';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  constructor(private readonly httpAdapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const { httpAdapter } = this.httpAdapterHost;
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string = API_MESSAGES.INTERNAL_ERROR;
    let customBody: Record<string, unknown> | null = null;

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
        const body = exceptionResponse as Record<string, unknown>;
        if (body.preserveRawBody === true) {
          const { preserveRawBody: _ignored, ...raw } = body;
          customBody = raw;
        } else if (Array.isArray(body.message)) {
          message = String(body.message[0] || API_MESSAGES.INTERNAL_ERROR);
        } else if (typeof body.message === 'string') {
          message = body.message;
        }
      }
    } else if (exception instanceof Error) {
      console.error('Unhandled API exception:', exception);
    }

    if (customBody) {
      httpAdapter.reply(response, customBody, statusCode);
      return;
    }

    httpAdapter.reply(
      response,
      {
        success: false,
        message,
        ...(process.env.NODE_ENV !== 'production' &&
        !(exception instanceof HttpException) &&
        exception instanceof Error
          ? { error: exception.message }
          : {}),
      },
      statusCode
    );
  }
}
