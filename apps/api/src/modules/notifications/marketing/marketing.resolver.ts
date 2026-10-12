import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PublicRateLimit } from '@core/rate-limit/public-rate-limit.guard';
import { ClientMetaParam } from '@modules/auth/decorators/client-meta.decorator';
import { MemberGuard } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import type { ClientMeta } from '@modules/auth/services/session.service';
import { MarketingEmailConsentOutput } from './dtos/marketing-email-consent.output';
import { SetMarketingEmailOptInInput } from './dtos/set-marketing-email-opt-in.input';
import { SetMarketingEmailOptInOutput } from './dtos/set-marketing-email-opt-in.output';
import { UnsubscribeMarketingEmailInput } from './dtos/unsubscribe-marketing-email.input';
import { UnsubscribeMarketingEmailOutput } from './dtos/unsubscribe-marketing-email.output';
import { MarketingConsentSource } from './marketing.constants';
import { MarketingConsentService } from './marketing-consent.service';

/** Member consent (MKT-1..5) and the public unsubscribe (MKT-15). */
@Resolver()
export class MarketingResolver {
  constructor(private readonly consent: MarketingConsentService) {}

  @MemberGuard()
  @Query(() => MarketingEmailConsentOutput)
  async marketingEmailConsent(@CurrentUser() user: MemberPrincipal): Promise<MarketingEmailConsentOutput> {
    return { consent: await this.consent.state(user.id) };
  }

  @MemberGuard()
  @Mutation(() => SetMarketingEmailOptInOutput)
  async setMarketingEmailOptIn(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: SetMarketingEmailOptInInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<SetMarketingEmailOptInOutput> {
    return { consent: await this.consent.set(user.id, input.optIn, input.source, meta) };
  }

  /** No session: the signed token is the authority (MKT-16). */
  @PublicRateLimit('marketing.unsubscribe')
  @Mutation(() => UnsubscribeMarketingEmailOutput)
  async unsubscribeMarketingEmail(
    @Args('input') input: UnsubscribeMarketingEmailInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<UnsubscribeMarketingEmailOutput> {
    return { ok: await this.consent.unsubscribe(input.token, MarketingConsentSource.UNSUBSCRIBE_LINK, meta) };
  }
}
