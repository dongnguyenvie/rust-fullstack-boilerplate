import { Args, Mutation, Resolver } from '@nestjs/graphql';
import { PublicRateLimit } from '@core/rate-limit/public-rate-limit.guard';
import { ClientMetaParam } from '@modules/auth/decorators/client-meta.decorator';
import type { ClientMeta } from '@modules/auth/services/session.service';
import { SubmitBanAppealInput } from './dtos/submit-ban-appeal.input';
import { SubmitBanAppealOutput } from './dtos/submit-ban-appeal.output';
import { MODERATION_RULES } from './moderation.constants';
import { AppealsService } from './services/appeals.service';

/** Ban and suspension appeals (moderation.md Appeals): the member side. The queue is `AdminAppealResolver`. */
@Resolver()
export class AppealResolver {
  constructor(private readonly appeals: AppealsService) {}

  /** MOD-82: no session; the appeal token from the refused sign-in proves who is appealing. */
  @PublicRateLimit('moderation.submitBanAppeal', {
    windowSeconds: MODERATION_RULES.appealRateWindowS,
    max: MODERATION_RULES.appealRateMax,
  })
  @Mutation(() => SubmitBanAppealOutput)
  async submitBanAppeal(
    @Args('input') input: SubmitBanAppealInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<SubmitBanAppealOutput> {
    return { appeal: await this.appeals.submit(input, meta) };
  }
}
