import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { MemberGuard } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import {
  CreateVerificationUploadInput,
  MyVerification,
  VerificationStart,
  VerificationUpload,
} from './dtos/verification.dto';
import { VerificationService } from './services/verification.service';

/** Selfie verification (MOD-60..70): the member's flow. The moderator queue is `AdminVerificationResolver`. */
@Resolver()
export class VerificationResolver {
  constructor(private readonly verification: VerificationService) {}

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
}
