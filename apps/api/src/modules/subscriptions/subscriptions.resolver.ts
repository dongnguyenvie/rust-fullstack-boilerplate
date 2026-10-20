import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { MemberGuard } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import { ConsumablesService } from './consumables/consumables.service';
import { PromoCodesService } from './promo/promo-codes.service';
import { ReferralsService } from './referrals/referrals.service';
import { ApplyInviteCodeInput } from './dtos/apply-invite-code.input';
import { ApplyInviteCodeOutput } from './dtos/apply-invite-code.output';
import { ConsumableProductsOutput } from './dtos/consumable-products.output';
import { MyBalancesOutput } from './dtos/my-balances.output';
import { MyInviteOutput } from './dtos/my-invite.output';
import { MySubscriptionOutput } from './dtos/my-subscription.output';
import { RedeemPromoCodeInput } from './dtos/redeem-promo-code.input';
import { RedeemPromoCodeOutput } from './dtos/redeem-promo-code.output';
import { RestorePurchasesInput } from './dtos/restore-purchases.input';
import { RestorePurchasesOutput } from './dtos/restore-purchases.output';
import { SubscriptionProductsOutput } from './dtos/subscription-products.output';
import { VerifyAppStoreConsumableInput } from './dtos/verify-app-store-consumable.input';
import { VerifyAppStoreConsumableOutput } from './dtos/verify-app-store-consumable.output';
import { VerifyAppStorePurchaseInput } from './dtos/verify-app-store-purchase.input';
import { VerifyAppStorePurchaseOutput } from './dtos/verify-app-store-purchase.output';
import { VerifyPlayConsumableInput } from './dtos/verify-play-consumable.input';
import { VerifyPlayConsumableOutput } from './dtos/verify-play-consumable.output';
import { VerifyPlayPurchaseInput } from './dtos/verify-play-purchase.input';
import { VerifyPlayPurchaseOutput } from './dtos/verify-play-purchase.output';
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
  @Query(() => MySubscriptionOutput)
  async mySubscription(@CurrentUser() user: MemberPrincipal): Promise<MySubscriptionOutput> {
    return { subscription: await this.subscriptions.mySubscription(user.id) };
  }

  /** The paywall catalog (Products table). */
  @MemberGuard()
  @Query(() => SubscriptionProductsOutput)
  async subscriptionProducts(): Promise<SubscriptionProductsOutput> {
    return { products: await this.subscriptions.products() };
  }

  /** SUB-7: the app finishes the transaction only after this returns. */
  @MemberGuard()
  @Mutation(() => VerifyAppStorePurchaseOutput)
  async verifyAppStorePurchase(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: VerifyAppStorePurchaseInput,
  ): Promise<VerifyAppStorePurchaseOutput> {
    return {
      subscription: await this.subscriptions.verifyAppStorePurchase(user.id, input.signedTransaction),
    };
  }

  /** SUB-7 (Google): verified, bound and acknowledged on the server; the app finishes the purchase after this returns. */
  @MemberGuard()
  @Mutation(() => VerifyPlayPurchaseOutput)
  async verifyPlayPurchase(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: VerifyPlayPurchaseInput,
  ): Promise<VerifyPlayPurchaseOutput> {
    return {
      subscription: await this.googlePlay.verifyPlayPurchase(user.id, input.productId, input.purchaseToken),
    };
  }

  /** SUB-10: Settings > Restore purchases. */
  @MemberGuard()
  @Mutation(() => RestorePurchasesOutput)
  async restorePurchases(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: RestorePurchasesInput,
  ): Promise<RestorePurchasesOutput> {
    const subscription =
      input.store === SubscriptionStore.PLAY_STORE
        ? await this.googlePlay.restorePurchases(user.id, input.purchaseTokens ?? [])
        : await this.subscriptions.restorePurchases(user.id, input.store, input.signedTransactions ?? []);
    return { subscription };
  }

  /** SUB-29: redeem a server promo code; returns the resulting plan. */
  @MemberGuard()
  @Mutation(() => RedeemPromoCodeOutput)
  async redeemPromoCode(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: RedeemPromoCodeInput,
  ): Promise<RedeemPromoCodeOutput> {
    await this.promoCodes.redeem(user.id, input.code);
    return { subscription: await this.subscriptions.mySubscription(user.id) };
  }

  /** SUB-42: the Super Like / Boost pack catalog. */
  @MemberGuard()
  @Query(() => ConsumableProductsOutput)
  async consumableProducts(): Promise<ConsumableProductsOutput> {
    return { products: await this.consumables.products() };
  }

  /** SUB-43: purchased Super Likes and Boosts left. */
  @MemberGuard()
  @Query(() => MyBalancesOutput)
  async myBalances(@CurrentUser() user: MemberPrincipal): Promise<MyBalancesOutput> {
    return { balances: await this.consumables.balances(user.id) };
  }

  /** SUB-42: the app finishes the transaction only after this returns. */
  @MemberGuard()
  @Mutation(() => VerifyAppStoreConsumableOutput)
  async verifyAppStoreConsumable(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: VerifyAppStoreConsumableInput,
  ): Promise<VerifyAppStoreConsumableOutput> {
    return { balances: await this.consumables.verifyAppStoreConsumable(user.id, input.signedTransaction) };
  }

  @MemberGuard()
  @Mutation(() => VerifyPlayConsumableOutput)
  async verifyPlayConsumable(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: VerifyPlayConsumableInput,
  ): Promise<VerifyPlayConsumableOutput> {
    return {
      balances: await this.consumables.verifyPlayConsumable(user.id, input.productId, input.purchaseToken),
    };
  }

  /** SUB-31: the member's invite code, link and progress. */
  @MemberGuard()
  @Query(() => MyInviteOutput)
  async myInvite(@CurrentUser() user: MemberPrincipal): Promise<MyInviteOutput> {
    return { invite: await this.referrals.myInvite(user.id) };
  }

  /** SUB-32: enter the code of the member who invited this one. */
  @MemberGuard()
  @Mutation(() => ApplyInviteCodeOutput)
  async applyInviteCode(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: ApplyInviteCodeInput,
  ): Promise<ApplyInviteCodeOutput> {
    return { invite: await this.referrals.applyCode(user.id, input.code) };
  }
}
