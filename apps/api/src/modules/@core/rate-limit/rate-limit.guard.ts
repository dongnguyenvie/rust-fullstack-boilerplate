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
import { RateLimiterService } from './rate-limiter.service';
import { TooManyRequestsException } from './too-many-requests.exception';

export const RATE_LIMIT_KEY = 'rateLimit';

export interface RateLimitOptions {
  /** Max requests per window per client IP. */
  limit: number;
  windowS: number;
  /** Redis key prefix — defaults to Class.handler. */
  keyPrefix?: string;
}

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

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly rateLimiter: RateLimiterService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const options = this.reflector.get<RateLimitOptions | undefined>(RATE_LIMIT_KEY, context.getHandler());
    if (!options) return true;

    const prefix = options.keyPrefix ?? `${context.getClass().name}.${context.getHandler().name}`;
    const key = `rl:${prefix}:${resolveClientIp(context)}`;
    const ok = await this.rateLimiter.consume(key, options.limit, options.windowS);
    if (!ok) {
      throw new TooManyRequestsException(await this.rateLimiter.retryAfter(key, options.windowS));
    }
    return true;
  }
}

/** Per-IP fixed-window rate limit on one route. */
export function RateLimit(options: RateLimitOptions) {
  return applyDecorators(SetMetadata(RATE_LIMIT_KEY, options), UseGuards(RateLimitGuard));
}
