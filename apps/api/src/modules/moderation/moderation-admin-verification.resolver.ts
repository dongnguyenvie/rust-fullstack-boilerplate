import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { PermissionKey } from '@repo/core';
import type { StaffPrincipal } from '@core/auth/principals';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PoliciesGuard } from '@core/guards/policies.guard';
import { ClientMetaParam } from '@modules/auth/decorators/client-meta.decorator';
import type { ClientMeta } from '@modules/auth/services/session.service';
import { AdminReviewVerificationInput } from './dtos/admin-review-verification.input';
import { AdminReviewVerificationOutput } from './dtos/admin-review-verification.output';
import { AdminVerificationQueueInput } from './dtos/admin-verification-queue.input';
import { AdminVerificationQueueOutput } from './dtos/admin-verification-queue.output';
import { VerificationService } from './services/verification.service';

/** Selfie verification (MOD-60..70): the moderator queue. */
@Resolver()
export class AdminVerificationResolver {
  constructor(private readonly verification: VerificationService) {}

  @PoliciesGuard({ permissions: [PermissionKey.PHOTO_REVIEW] })
  @Query(() => AdminVerificationQueueOutput)
  adminVerificationQueue(
    @Args('input') input: AdminVerificationQueueInput,
  ): Promise<AdminVerificationQueueOutput> {
    return this.verification.queue(input.first, input.after);
  }

  @PoliciesGuard({ permissions: [PermissionKey.PHOTO_REVIEW] })
  @Mutation(() => AdminReviewVerificationOutput)
  async adminReviewVerification(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: AdminReviewVerificationInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminReviewVerificationOutput> {
    return {
      item: await this.verification.review(user.id, input.requestId, input.decision, input.reason, meta),
    };
  }
}
