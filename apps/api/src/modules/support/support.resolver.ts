import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { PermissionKey } from '@repo/core';
import { UseGuards } from '@nestjs/common';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PoliciesGuard } from '@core/guards/policies.guard';
import { hashToMd5 } from '@core/utils/hash';
import { RateLimiterService } from '@core/rate-limit/rate-limiter.service';
import { TooManyRequestsException } from '@core/rate-limit/too-many-requests.exception';
import { ClientMetaParam } from '../auth/decorators/client-meta.decorator';
import type { MemberPrincipal } from '../auth/guards/member-auth.guard';
import type { ClientMeta } from '../auth/services/session.service';
import {
  CloseSupportRequestInput,
  SubmitSupportRequestInput,
  SupportRequestConnection,
  SupportRequestOutput,
  SupportRequestsFilterInput,
} from './dtos/support.dto';
import { OptionalMemberAuthGuard } from './optional-member-auth.guard';
import { SUPPORT_RATE_LIMIT } from './support.constants';
import { SupportService } from './support.service';

@Resolver()
export class SupportResolver {
  constructor(
    private readonly support: SupportService,
    private readonly rateLimiter: RateLimiterService,
  ) {}

  /** Signed-in (app) or anonymous (website form); limited per member, or per IP when anonymous (APP-18). */
  @UseGuards(OptionalMemberAuthGuard)
  @Mutation(() => SupportRequestOutput)
  async submitSupportRequest(
    @CurrentUser() user: MemberPrincipal | undefined,
    @Args('input') input: SubmitSupportRequestInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<SupportRequestOutput> {
    const subject = user ? `user:${user.id}` : `ip:${meta.ip ?? 'unknown'}`;
    const key = `rl:support.submit:${hashToMd5(subject)}`;
    const allowed = await this.rateLimiter.consume(key, SUPPORT_RATE_LIMIT.max, SUPPORT_RATE_LIMIT.windowSeconds);
    if (!allowed) {
      throw new TooManyRequestsException(await this.rateLimiter.retryAfter(key, SUPPORT_RATE_LIMIT.windowSeconds));
    }
    return this.support.submit(user?.id ?? null, input);
  }

  @PoliciesGuard({ permissions: [PermissionKey.SUPPORT_READ] })
  @Query(() => SupportRequestConnection)
  supportRequests(@Args('filter', { nullable: true }) filter?: SupportRequestsFilterInput): Promise<SupportRequestConnection> {
    return this.support.list(filter ?? ({} as SupportRequestsFilterInput));
  }

  @PoliciesGuard({ permissions: [PermissionKey.SUPPORT_REPLY] })
  @Mutation(() => SupportRequestOutput)
  closeSupportRequest(
    @CurrentUser() user: { id: string },
    @Args('input') input: CloseSupportRequestInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<SupportRequestOutput> {
    return this.support.close(user.id, input, meta);
  }
}
