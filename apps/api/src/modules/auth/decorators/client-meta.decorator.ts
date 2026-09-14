import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { GqlContextType, GqlExecutionContext } from '@nestjs/graphql';
import type { ClientMeta } from '../services/session.service';

interface RequestLike {
  ip?: string;
  socket?: { remoteAddress?: string };
  headers?: Record<string, string | string[] | undefined>;
}

/** Client IP and user agent of the current request, for sessions, consent rows and rate limits. */
export const ClientMetaParam = createParamDecorator((_data: unknown, ctx: ExecutionContext): ClientMeta => {
  const req: RequestLike | undefined =
    ctx.getType<GqlContextType>() === 'graphql'
      ? GqlExecutionContext.create(ctx).getContext<{ req?: RequestLike }>().req
      : ctx.switchToHttp().getRequest<RequestLike>();
  const ua = req?.headers?.['user-agent'];
  return {
    ip: req?.ip ?? req?.socket?.remoteAddress ?? null,
    userAgent: (Array.isArray(ua) ? ua[0] : ua)?.slice(0, 300) ?? null,
  };
});
