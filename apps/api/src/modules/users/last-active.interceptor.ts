import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { GqlContextType, GqlExecutionContext } from '@nestjs/graphql';
import { Observable } from 'rxjs';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import type { MemberPrincipal } from '@core/auth/principals';
import { LAST_ACTIVE_THROTTLE_S, lastActiveKey } from './users.constants';

/**
 * DIS-80: every member-authenticated request stamps `users.last_active_at`,
 * at most once per LAST_ACTIVE_THROTTLE_S per member (Redis SET NX gate).
 * Runs after the guards, so `req.user` is set; staff principals are skipped.
 * Never delays or fails the request.
 */
@Injectable()
export class LastActiveInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LastActiveInterceptor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req =
      context.getType<GqlContextType>() === 'graphql'
        ? GqlExecutionContext.create(context).getContext()?.req
        : context.switchToHttp().getRequest();
    const user = req?.user as (MemberPrincipal & { role?: unknown }) | undefined;
    if (user?.id && user.sessionId && user.role === undefined) void this.touch(user.id);
    return next.handle();
  }

  private async touch(userId: string): Promise<void> {
    try {
      const fresh = await this.redis
        .getClient()
        .set(lastActiveKey(userId), '1', 'EX', LAST_ACTIVE_THROTTLE_S, 'NX');
      if (fresh !== 'OK') return;
      await this.prisma.user.updateMany({ where: { id: userId }, data: { lastActiveAt: new Date() } });
    } catch (error) {
      this.logger.warn(`last active for ${userId} not stored: ${(error as Error).message}`);
    }
  }
}
