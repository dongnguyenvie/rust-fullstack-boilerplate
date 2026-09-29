import { Args, ID, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { PermissionKey } from '@repo/core';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PoliciesGuard } from '@core/guards/policies.guard';
import { ClientMetaParam } from '../auth/decorators/client-meta.decorator';
import { MemberGuard, type MemberPrincipal } from '../auth/guards/member-auth.guard';
import type { ClientMeta } from '../auth/services/session.service';
import {
  CreateVerificationUploadInput,
  MyVerification,
  ReviewVerificationInput,
  VerificationQueueItem,
  VerificationQueuePage,
  VerificationStart,
  VerificationUpload,
} from './dtos/verification.dto';
import { VerificationService } from './services/verification.service';

/** Selfie verification (MOD-60..70): the member's flow and the moderator queue. */
@Resolver()
export class VerificationResolver {
  constructor(private readonly verification: VerificationService) {}

  // ---- member side -------------------------------------------------------

  @MemberGuard()
  @Query(() => MyVerification)
  myVerification(@CurrentUser() user: MemberPrincipal) {
    return this.verification.mine(user.id);
  }

  @MemberGuard()
  @Mutation(() => VerificationStart)
  startVerification(@CurrentUser() user: MemberPrincipal) {
    return this.verification.start(user.id);
  }

  @MemberGuard()
  @Mutation(() => VerificationUpload)
  createVerificationUpload(@CurrentUser() user: MemberPrincipal, @Args('input') input: CreateVerificationUploadInput) {
    return this.verification.createUpload(user.id, input.requestId, input.contentType, input.sizeBytes);
  }

  @MemberGuard()
  @Mutation(() => MyVerification)
  submitVerification(@CurrentUser() user: MemberPrincipal, @Args('requestId', { type: () => ID }) requestId: string) {
    return this.verification.submit(user.id, requestId);
  }

  // ---- moderator queue ---------------------------------------------------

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
    @CurrentUser() user: { id: string },
    @Args('input') input: ReviewVerificationInput,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    return this.verification.review(user.id, input.requestId, input.decision, input.reason, meta);
  }
}
