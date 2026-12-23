import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { COMMON_API_MESSAGES } from '../../constants/api.constants';
import { buildApiError } from '../utils/api-response.util';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  private extractErrorDetails(exceptionResponse: string | object): {
    message: string;
    code?: string;
  } {
    if (typeof exceptionResponse === 'string') {
      return { message: exceptionResponse };
    }

    const body = exceptionResponse as { message?: string | string[]; code?: string };
    const code = typeof body.code === 'string' && body.code.trim() ? body.code : undefined;

    if (Array.isArray(body.message)) {
      return { message: body.message.join(', '), code };
    }
    if (typeof body.message === 'string' && body.message.trim().length > 0) {
      return { message: body.message, code };
    }

    return { message: COMMON_API_MESSAGES.REQUEST_FAILED, code };
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const { message, code } = this.extractErrorDetails(exception.getResponse());

      if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
        this.logger.error(
          `${request.method} ${request.url} -> ${status}: ${message}`,
          exception.stack
        );
      }

      response.status(status).json(buildApiError(status, message, { code }));
      return;
    }

    const status = HttpStatus.INTERNAL_SERVER_ERROR;
    const message = COMMON_API_MESSAGES.INTERNAL_SERVER_ERROR;
    const devError =
      process.env.NODE_ENV !== 'production' && exception instanceof Error
        ? exception.message
        : undefined;

    this.logger.error(
      `${request.method} ${request.url} -> ${status}`,
      exception instanceof Error ? exception.stack : String(exception)
    );

    response.status(status).json(buildApiError(status, message, { error: devError }));
  }
}
