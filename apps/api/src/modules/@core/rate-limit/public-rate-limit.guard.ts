import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { hashToMd5 } from '@core/utils/hash';
import { resolveClientIp } from './rate-limit.guard';
import { RateLimiterService } from './rate-limiter.service';
import { TooManyRequestsException } from './too-many-requests.exception';

export const PUBLIC_RATE_LIMIT_OPERATION_KEY = 'publicRateLimit:operation';
export const PUBLIC_RATE_LIMIT_WINDOW_KEY = 'publicRateLimit:window';

export const PUBLIC_RATE_LIMIT_MESSAGE = 'Too many attempts. Please wait a few minutes and try again.';

export interface PublicRateLimitWindow {
  readonly windowSeconds: number;
  readonly max: number;
}

/** Default window for unauthenticated operations: 10 calls per 10 minutes per IP. */
export const PUBLIC_RATE_LIMIT: PublicRateLimitWindow = { windowSeconds: 600, max: 10 };

/**
 * Fixed-window limit for unauthenticated operations (OTP request, sign-in):
 * `PUBLIC_RATE_LIMIT` per operation per client IP. The IP is hashed before it becomes part of a Redis key, so the
 * key space never stores raw addresses. Fails open with Redis down, like
 * every caller of `RateLimiterService`.
 *
 * Needs no module registration: `Reflector` and the global `CoreModule`'s
 * `RateLimiterService` are resolvable from any module.
 */
@Injectable()
export class PublicRateLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly rateLimiter: RateLimiterService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const operation =
      this.reflector.get<string | undefined>(PUBLIC_RATE_LIMIT_OPERATION_KEY, context.getHandler()) ??
      `${context.getClass().name}.${context.getHandler().name}`;
    const window =
      this.reflector.get<PublicRateLimitWindow | undefined>(PUBLIC_RATE_LIMIT_WINDOW_KEY, context.getHandler()) ??
      PUBLIC_RATE_LIMIT;
    const key = `rl:${operation}:${hashToMd5(`ip:${resolveClientIp(context)}`)}`;

    const allowed = await this.rateLimiter.consume(key, window.max, window.windowSeconds);
    if (!allowed) {
      throw new TooManyRequestsException(PUBLIC_RATE_LIMIT_MESSAGE);
    }
    return true;
  }
}

/**
 * Public, per-IP rate limit on one unauthenticated operation. `window` defaults
 * to `PUBLIC_RATE_LIMIT`; pass another only for an operation whose legitimate
 * traffic is bursty.
 */
export function PublicRateLimit(operation: string, window: PublicRateLimitWindow = PUBLIC_RATE_LIMIT) {
  return applyDecorators(
    SetMetadata(PUBLIC_RATE_LIMIT_OPERATION_KEY, operation),
    SetMetadata(PUBLIC_RATE_LIMIT_WINDOW_KEY, window),
    UseGuards(PublicRateLimitGuard),
  );
}
