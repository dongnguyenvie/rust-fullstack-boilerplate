import { Args, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { PermissionKey } from '@repo/core';
import type { StaffPrincipal } from '@core/auth/principals';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PoliciesGuard } from '@core/guards/policies.guard';
import { ClientMetaParam } from '../auth/decorators/client-meta.decorator';
import type { ClientMeta } from '../auth/services/session.service';
import { ReviewVerificationInput, VerificationQueueItem, VerificationQueuePage } from './dtos/verification.dto';
import { VerificationService } from './services/verification.service';

/** Selfie verification (MOD-60..70): the moderator queue. */
@Resolver()
export class AdminVerificationResolver {
  constructor(private readonly verification: VerificationService) {}

  @PoliciesGuard({ permissions: [PermissionKey.PHOTO_REVIEW] })
  @Query(() => VerificationQueuePage)
  verificationQueue(
    @Args('first', { type: () => Int, nullable: true }) first: number | null,
    @Args('after', { type: () => String, nullable: true }) after: string | null,
  ) {
    return this.verification.queue(first ?? undefined, after);
  }

  @PoliciesGuard({ permissions: [PermissionKey.PHOTO_REVIEW] })
  @Mutation(() => VerificationQueueItem)
  reviewVerification(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: ReviewVerificationInput,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    return this.verification.review(user.id, input.requestId, input.decision, input.reason, meta);
  }
}
