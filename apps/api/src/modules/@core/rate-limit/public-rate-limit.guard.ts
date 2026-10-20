import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlContextType, GqlExecutionContext } from '@nestjs/graphql';
import { hashToMd5 } from '@core/utils/hash';
import { RateLimiterService } from './rate-limiter.service';
import { TooManyRequestsException } from './too-many-requests.exception';

export const PUBLIC_RATE_LIMIT_OPERATION_KEY = 'publicRateLimit:operation';
export const PUBLIC_RATE_LIMIT_WINDOW_KEY = 'publicRateLimit:window';

export interface PublicRateLimitWindow {
  readonly windowSeconds: number;
  readonly max: number;
}

/** Default window for unauthenticated operations: 10 calls per 10 minutes per IP. */
export const PUBLIC_RATE_LIMIT: PublicRateLimitWindow = { windowSeconds: 600, max: 10 };

/** Session refresh (member and admin): many clients behind one carrier NAT refresh on their own timers. */
export const PUBLIC_REFRESH_RATE_LIMIT: PublicRateLimitWindow = { windowSeconds: 600, max: 100 };

interface RequestLike {
  ip?: string;
  socket?: { remoteAddress?: string };
}

/**
 * Client IP for a GraphQL or HTTP request: Express's `req.ip`, which honours
 * the `trust proxy` hop count set at bootstrap (`TRUST_PROXY_HOPS`,
 * design-contracts §9). `x-forwarded-for` is deliberately not parsed here —
 * its left-most entry is written by the client and would let a caller pick
 * their own rate-limit key.
 */
export function resolveClientIp(context: ExecutionContext): string {
  const req: RequestLike | undefined =
    context.getType<GqlContextType>() === 'graphql'
      ? GqlExecutionContext.create(context).getContext<{ req?: RequestLike }>().req
      : context.switchToHttp().getRequest<RequestLike>();
  return (req?.ip ?? req?.socket?.remoteAddress ?? 'unknown').trim();
}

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
      this.reflector.get<PublicRateLimitWindow | undefined>(
        PUBLIC_RATE_LIMIT_WINDOW_KEY,
        context.getHandler(),
      ) ?? PUBLIC_RATE_LIMIT;
    const key = `rl:${operation}:${hashToMd5(`ip:${resolveClientIp(context)}`)}`;

    const allowed = await this.rateLimiter.consume(key, window.max, window.windowSeconds);
    if (!allowed) {
      throw new TooManyRequestsException(await this.rateLimiter.retryAfter(key, window.windowSeconds));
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
