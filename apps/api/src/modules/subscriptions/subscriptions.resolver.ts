import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { MemberGuard, type MemberPrincipal } from '@modules/auth/guards/member-auth.guard';
import { MySubscription, RestorePurchasesInput, SubscriptionProduct } from './dtos/subscription.dto';
import { SubscriptionsService } from './subscriptions.service';

@Resolver()
export class SubscriptionsResolver {
  constructor(private readonly subscriptions: SubscriptionsService) {}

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

  /** SUB-10: Settings > Restore purchases. */
  @MemberGuard()
  @Mutation(() => MySubscription)
  restorePurchases(@CurrentUser() user: MemberPrincipal, @Args('input') input: RestorePurchasesInput) {
    return this.subscriptions.restorePurchases(
      user.id,
      input.store,
      input.signedTransactions ?? [],
      input.purchaseTokens ?? [],
    );
  }
}
