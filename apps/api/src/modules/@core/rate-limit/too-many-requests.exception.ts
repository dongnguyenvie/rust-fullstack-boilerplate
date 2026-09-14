import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * 429 with an object body shaped like Nest's built-in exceptions
 * (`{ statusCode, message, error }`). The shape matters on GraphQL: the Apollo
 * driver only copies an exception's status into `extensions.status` when its
 * response carries `statusCode`, and `formatError` derives `extensions.code`
 * (`TOO_MANY_REQUESTS`) from that status. A bare `new HttpException('…', 429)`
 * has a string response, so clients saw `INTERNAL_SERVER_ERROR` instead.
 */
export class TooManyRequestsException extends HttpException {
  constructor(message: string) {
    super(
      { statusCode: HttpStatus.TOO_MANY_REQUESTS, message, error: 'Too Many Requests' },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
