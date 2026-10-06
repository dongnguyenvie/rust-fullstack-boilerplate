import { Args, Mutation, Resolver } from '@nestjs/graphql';
import type { MemberPrincipal } from '@core/auth/principals';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { MemberGuard } from '@core/guards/member-auth.guard';
import { OptionalMemberGuard } from '@core/guards/optional-member-auth.guard';
import { hashToMd5 } from '@core/utils/hash';
import { RateLimiterService } from '@core/rate-limit/rate-limiter.service';
import { TooManyRequestsException } from '@core/rate-limit/too-many-requests.exception';
import { ClientMetaParam } from '../auth/decorators/client-meta.decorator';
import type { ClientMeta } from '../auth/services/session.service';
import { SubmitSupportRequestInput, SupportRequestModel } from './dtos/support.dto';
import { CreatePresignedUploadInput, FileDataOutput, FileIdInput, PresignedUploadDataOutput } from '../files/files.dto';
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
  @Mutation(() => SupportRequestModel)
  async submitSupportRequest(
    @CurrentUser() user: MemberPrincipal | undefined,
    @Args('input') input: SubmitSupportRequestInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<SupportRequestModel> {
    const subject = user ? `user:${user.id}` : `ip:${meta.ip ?? 'unknown'}`;
    const key = `rl:support.submit:${hashToMd5(subject)}`;
    const allowed = await this.rateLimiter.consume(key, SUPPORT_RATE_LIMIT.max, SUPPORT_RATE_LIMIT.windowSeconds);
    if (!allowed) {
      throw new TooManyRequestsException(await this.rateLimiter.retryAfter(key, SUPPORT_RATE_LIMIT.windowSeconds));
    }
    return this.support.submit(user?.id ?? null, input);
  }

  /** APP-20b step 1: presigned PUT for a private `SUPPORT_SCREENSHOT` of the signed-in member (`featureType` and `isPublic` are ignored). */
  @MemberGuard()
  @Mutation(() => PresignedUploadDataOutput)
  async createSupportScreenshotUpload(@CurrentUser() user: MemberPrincipal, @Args('input') input: CreatePresignedUploadInput) {
    return { data: await this.support.createScreenshotUpload(user.id, input) };
  }

  /** APP-20b step 3: confirms the member's own screenshot upload; its id goes on `submitSupportRequest`. */
  @MemberGuard()
  @Mutation(() => FileDataOutput)
  async confirmSupportScreenshotUpload(@CurrentUser() user: MemberPrincipal, @Args('input') input: FileIdInput) {
    return { data: await this.support.confirmScreenshotUpload(user.id, input.id) };
  }
}
