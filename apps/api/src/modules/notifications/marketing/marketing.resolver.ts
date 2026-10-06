import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PublicRateLimit } from '@core/rate-limit/public-rate-limit.guard';
import { ClientMetaParam } from '@modules/auth/decorators/client-meta.decorator';
import { MemberGuard } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import type { ClientMeta } from '@modules/auth/services/session.service';
import { MarketingEmailConsent } from './dtos/marketing.dto';
import { MarketingConsentSource, MemberConsentSource } from './marketing.constants';
import { MarketingConsentService } from './marketing-consent.service';

/** Member consent (MKT-1..5) and the public unsubscribe (MKT-15). */
@Resolver()
export class MarketingResolver {
  constructor(private readonly consent: MarketingConsentService) {}

  @MemberGuard()
  @Query(() => MarketingEmailConsent)
  marketingEmailConsent(@CurrentUser() user: MemberPrincipal) {
    return this.consent.state(user.id);
  }

  @MemberGuard()
  @Mutation(() => MarketingEmailConsent)
  setMarketingEmailOptIn(
    @CurrentUser() user: MemberPrincipal,
    @Args('optIn') optIn: boolean,
    @Args('source', { type: () => MemberConsentSource }) source: MemberConsentSource,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    return this.consent.set(user.id, optIn, source as unknown as MarketingConsentSource, meta);
  }

  /** No session: the signed token is the authority (MKT-16). */
  @PublicRateLimit('marketing.unsubscribe')
  @Mutation(() => Boolean)
  unsubscribeMarketingEmail(@Args('token') token: string, @ClientMetaParam() meta: ClientMeta) {
    return this.consent.unsubscribe(token, MarketingConsentSource.UNSUBSCRIBE_LINK, meta);
  }
}
