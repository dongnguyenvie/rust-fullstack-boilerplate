import { Catch, ArgumentsHost, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { Request, Response } from 'express';
import { captureError } from '../observability/capture-error';

// Global exception filter — handles HTTP and GraphQL contexts
@Catch()
export class AllExceptionsFilter extends BaseExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    // GraphQL context: let NestJS/Apollo handle error formatting natively
    if (host.getType<string>() === 'graphql') {
      if (exception instanceof Error && !(exception instanceof HttpException)) {
        this.logger.error('GraphQL error', exception.stack);
      }
      throw exception;
    }

    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    // Express middleware that runs before Nest (body-parser) rejects with
    // `http-errors` objects: a 4xx `status` and `expose: true` for a body over
    // the size limit (413) or malformed JSON (400). They are not HttpExceptions,
    // and reporting them as 500 told the caller the server broke and wrote an
    // ERROR with a stack for every oversized or malformed request.
    const clientError =
      !(exception instanceof HttpException) &&
      typeof exception === 'object' &&
      exception !== null &&
      (exception as { expose?: unknown }).expose === true &&
      typeof (exception as { status?: unknown }).status === 'number' &&
      (exception as { status: number }).status >= 400 &&
      (exception as { status: number }).status < 500;

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : clientError
          ? (exception as { status: number }).status
          : HttpStatus.INTERNAL_SERVER_ERROR;

    const message =
      exception instanceof HttpException
        ? exception.getResponse()
        : clientError
          ? (exception as Error).message
          : 'Internal server error';

    if (status >= 500) {
      captureError(exception, { userId: (request as any).user?.id, requestId: (request as any).id });
      this.logger.error(
        `${request.method} ${request.url} — ${status}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    response.status(status).json({
      statusCode: status,
      message: typeof message === 'object' ? (message as { message?: unknown }).message || message : message,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
