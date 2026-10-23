import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { MemberGuard } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import { CreateVerificationUploadInput } from './dtos/create-verification-upload.input';
import { CreateVerificationUploadOutput } from './dtos/create-verification-upload.output';
import { MyVerificationOutput } from './dtos/my-verification.output';
import { StartVerificationOutput } from './dtos/start-verification.output';
import { SubmitVerificationInput } from './dtos/submit-verification.input';
import { SubmitVerificationOutput } from './dtos/submit-verification.output';
import { VerificationSubmissionService } from './services/verification-submission.service';

/** Selfie verification (MOD-60..70): the member's flow. The moderator queue is `AdminVerificationResolver`. */
@Resolver()
export class VerificationResolver {
  constructor(private readonly verification: VerificationSubmissionService) {}

  @MemberGuard()
  @Query(() => MyVerificationOutput)
  async myVerification(@CurrentUser() user: MemberPrincipal): Promise<MyVerificationOutput> {
    return { verification: await this.verification.mine(user.id) };
  }

  @MemberGuard()
  @Mutation(() => StartVerificationOutput)
  async startVerification(@CurrentUser() user: MemberPrincipal): Promise<StartVerificationOutput> {
    return { request: await this.verification.start(user.id) };
  }

  @MemberGuard()
  @Mutation(() => CreateVerificationUploadOutput)
  async createVerificationUpload(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: CreateVerificationUploadInput,
  ): Promise<CreateVerificationUploadOutput> {
    return {
      upload: await this.verification.createUpload(
        user.id,
        input.requestId,
        input.contentType,
        input.sizeBytes,
      ),
    };
  }

  @MemberGuard()
  @Mutation(() => SubmitVerificationOutput)
  async submitVerification(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: SubmitVerificationInput,
  ): Promise<SubmitVerificationOutput> {
    return { verification: await this.verification.submit(user.id, input.requestId) };
  }
}
