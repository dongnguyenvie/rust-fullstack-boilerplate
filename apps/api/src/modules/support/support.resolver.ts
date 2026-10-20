import { Args, Mutation, Resolver } from '@nestjs/graphql';
import type { MemberPrincipal } from '@core/auth/principals';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { MemberGuard } from '@core/guards/member-auth.guard';
import { OptionalMemberGuard } from '@core/guards/optional-member-auth.guard';
import { hashToMd5 } from '@core/utils/hash';
import { RateLimiterService } from '@core/rate-limit/rate-limiter.service';
import { TooManyRequestsException } from '@core/rate-limit/too-many-requests.exception';
import { ClientMetaParam } from '@modules/auth/decorators/client-meta.decorator';
import type { ClientMeta } from '@modules/auth/services/session.service';
import { ConfirmSupportScreenshotUploadInput } from './dtos/confirm-support-screenshot-upload.input';
import { ConfirmSupportScreenshotUploadOutput } from './dtos/confirm-support-screenshot-upload.output';
import { CreateSupportScreenshotUploadInput } from './dtos/create-support-screenshot-upload.input';
import { CreateSupportScreenshotUploadOutput } from './dtos/create-support-screenshot-upload.output';
import { SubmitSupportRequestInput } from './dtos/submit-support-request.input';
import { SubmitSupportRequestOutput } from './dtos/submit-support-request.output';
import { SUPPORT_RATE_LIMIT } from './support.constants';
import { SupportService } from './support.service';

/** The member and website side of support. The admin inbox is `AdminSupportResolver`. */
@Resolver()
export class SupportResolver {
  constructor(
    private readonly support: SupportService,
    private readonly rateLimiter: RateLimiterService,
  ) {}

  /** Signed-in (app) or anonymous (website form); limited per member, or per IP when anonymous (APP-18). */
  @OptionalMemberGuard()
  @Mutation(() => SubmitSupportRequestOutput)
  async submitSupportRequest(
    @CurrentUser() user: MemberPrincipal | undefined,
    @Args('input') input: SubmitSupportRequestInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<SubmitSupportRequestOutput> {
    const subject = user ? `user:${user.id}` : `ip:${meta.ip ?? 'unknown'}`;
    const key = `rl:support.submit:${hashToMd5(subject)}`;
    const allowed = await this.rateLimiter.consume(
      key,
      SUPPORT_RATE_LIMIT.max,
      SUPPORT_RATE_LIMIT.windowSeconds,
    );
    if (!allowed) {
      throw new TooManyRequestsException(
        await this.rateLimiter.retryAfter(key, SUPPORT_RATE_LIMIT.windowSeconds),
      );
    }
    return { request: await this.support.submit(user?.id ?? null, input) };
  }

  /** APP-20b step 1: presigned PUT for a private `SUPPORT_SCREENSHOT` of the signed-in member. */
  @MemberGuard()
  @Mutation(() => CreateSupportScreenshotUploadOutput)
  async createSupportScreenshotUpload(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: CreateSupportScreenshotUploadInput,
  ): Promise<CreateSupportScreenshotUploadOutput> {
    return { upload: await this.support.createScreenshotUpload(user.id, input) };
  }

  /** APP-20b step 3: confirms the member's own screenshot upload; its id goes on `submitSupportRequest`. */
  @MemberGuard()
  @Mutation(() => ConfirmSupportScreenshotUploadOutput)
  async confirmSupportScreenshotUpload(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: ConfirmSupportScreenshotUploadInput,
  ): Promise<ConfirmSupportScreenshotUploadOutput> {
    return { file: await this.support.confirmScreenshotUpload(user.id, input.id) };
  }
}
