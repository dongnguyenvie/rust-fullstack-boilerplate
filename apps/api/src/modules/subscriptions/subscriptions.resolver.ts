import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { MemberGuard, type MemberPrincipal } from '@modules/auth/guards/member-auth.guard';
import { PoliciesGuard } from '@core/guards/policies.guard';
import { PermissionKey } from '@repo/core';
import { ClientMetaParam } from '../auth/decorators/client-meta.decorator';
import type { ClientMeta } from '../auth/services/session.service';
import { Balances, ConsumableProduct } from './consumables/consumable.dto';
import { ConsumablesService } from './consumables/consumables.service';
import { CreatePromoCodeInput, PromoCodeOutput } from './promo/promo-code.dto';
import { PromoCodesService } from './promo/promo-codes.service';
import { MyInvite } from './referrals/referral.dto';
import { ReferralsService } from './referrals/referrals.service';
import { MySubscription, RestorePurchasesInput, SubscriptionProduct } from './dtos/subscription.dto';
import { SubscriptionStore } from '@repo/core';
import { GooglePlayPurchasesService } from './google-play/google-play-purchases.service';
import { SubscriptionsService } from './subscriptions.service';

@Resolver()
export class SubscriptionsResolver {
  constructor(
    private readonly subscriptions: SubscriptionsService,
    private readonly googlePlay: GooglePlayPurchasesService,
    private readonly promoCodes: PromoCodesService,
    private readonly referrals: ReferralsService,
    private readonly consumables: ConsumablesService,
  ) {}

  /** SUB-4, SUB-16: plan, status, renewal and the store's management link. */
  @MemberGuard()
  @Query(() => MySubscription)
  mySubscription(@CurrentUser() user: MemberPrincipal) {
    return this.subscriptions.mySubscription(user.id);
  }

  /** The paywall catalog (Products table). */
  @MemberGuard()
  @Query(() => [SubscriptionProduct])
  subscriptionProducts() {
    return this.subscriptions.products();
  }

  /** SUB-7: the app finishes the transaction only after this returns. */
  @MemberGuard()
  @Mutation(() => MySubscription)
  verifyAppStorePurchase(
    @CurrentUser() user: MemberPrincipal,
    @Args('signedTransaction') signedTransaction: string,
  ) {
    return this.subscriptions.verifyAppStorePurchase(user.id, signedTransaction);
  }

  /** SUB-7 (Google): verified, bound and acknowledged on the server; the app finishes the purchase after this returns. */
  @MemberGuard()
  @Mutation(() => MySubscription)
  verifyPlayPurchase(
    @CurrentUser() user: MemberPrincipal,
    @Args('productId') productId: string,
    @Args('purchaseToken') purchaseToken: string,
  ) {
    return this.googlePlay.verifyPlayPurchase(user.id, productId, purchaseToken);
  }

  /** SUB-10: Settings > Restore purchases. */
  @MemberGuard()
  @Mutation(() => MySubscription)
  restorePurchases(@CurrentUser() user: MemberPrincipal, @Args('input') input: RestorePurchasesInput) {
    if (input.store === SubscriptionStore.PLAY_STORE) {
      return this.googlePlay.restorePurchases(user.id, input.purchaseTokens ?? []);
    }
    return this.subscriptions.restorePurchases(user.id, input.store, input.signedTransactions ?? []);
  }

  /** SUB-29: redeem a server promo code; returns the resulting plan. */
  @MemberGuard()
  @Mutation(() => MySubscription)
  async redeemPromoCode(@CurrentUser() user: MemberPrincipal, @Args('code') code: string) {
    await this.promoCodes.redeem(user.id, code);
    return this.subscriptions.mySubscription(user.id);
  }

  /** SUB-42: the Super Like / Boost pack catalog. */
  @MemberGuard()
  @Query(() => [ConsumableProduct])
  consumableProducts() {
    return this.consumables.products();
  }

  /** SUB-43: purchased Super Likes and Boosts left. */
  @MemberGuard()
  @Query(() => Balances)
  myBalances(@CurrentUser() user: MemberPrincipal) {
    return this.consumables.balances(user.id);
  }

  /** SUB-42: the app finishes the transaction only after this returns. */
  @MemberGuard()
  @Mutation(() => Balances)
  verifyAppStoreConsumable(@CurrentUser() user: MemberPrincipal, @Args('signedTransaction') signedTransaction: string) {
    return this.consumables.verifyAppStoreConsumable(user.id, signedTransaction);
  }

  @MemberGuard()
  @Mutation(() => Balances)
  verifyPlayConsumable(
    @CurrentUser() user: MemberPrincipal,
    @Args('productId') productId: string,
    @Args('purchaseToken') purchaseToken: string,
  ) {
    return this.consumables.verifyPlayConsumable(user.id, productId, purchaseToken);
  }

  /** SUB-31: the member's invite code, link and progress. */
  @MemberGuard()
  @Query(() => MyInvite)
  myInvite(@CurrentUser() user: MemberPrincipal) {
    return this.referrals.myInvite(user.id);
  }

  /** SUB-32: enter the code of the member who invited this one. */
  @MemberGuard()
  @Mutation(() => MyInvite)
  applyInviteCode(@CurrentUser() user: MemberPrincipal, @Args('code') code: string) {
    return this.referrals.applyCode(user.id, code);
  }

  @PoliciesGuard({ permissions: [PermissionKey.APP_CONFIG_WRITE] })
  @Query(() => [PromoCodeOutput])
  adminPromoCodes() {
    return this.promoCodes.list();
  }

  @PoliciesGuard({ permissions: [PermissionKey.APP_CONFIG_WRITE] })
  @Mutation(() => PromoCodeOutput)
  createPromoCode(
    @CurrentUser() user: { id: string },
    @Args('input') input: CreatePromoCodeInput,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    return this.promoCodes.create(user.id, input, meta);
  }

  @PoliciesGuard({ permissions: [PermissionKey.APP_CONFIG_WRITE] })
  @Mutation(() => PromoCodeOutput)
  setPromoCodeActive(
    @CurrentUser() user: { id: string },
    @Args('id') id: string,
    @Args('active') active: boolean,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    return this.promoCodes.setActive(user.id, id, active, meta);
  }
}
