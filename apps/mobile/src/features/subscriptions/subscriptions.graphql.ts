import { graphql } from '@/graphql';

export const SubscriptionProductsQuery = graphql(`
  query SubscriptionProducts {
    subscriptionProducts {
      productId
      plan
      periodMonths
    }
  }
`);

export const MySubscriptionQuery = graphql(`
  query MySubscription {
    mySubscription {
      plan
      status
      store
      expiresAt
      willRenew
      managementUrl
      isTrial
      source
    }
  }
`);

export const VerifyAppStorePurchaseMutation = graphql(`
  mutation VerifyAppStorePurchase($signedTransaction: String!) {
    verifyAppStorePurchase(signedTransaction: $signedTransaction) {
      plan
      status
      expiresAt
    }
  }
`);

export const VerifyPlayPurchaseMutation = graphql(`
  mutation VerifyPlayPurchase($productId: String!, $purchaseToken: String!) {
    verifyPlayPurchase(productId: $productId, purchaseToken: $purchaseToken) {
      plan
      status
      expiresAt
    }
  }
`);

export const RestorePurchasesMutation = graphql(`
  mutation RestorePurchases($input: RestorePurchasesInput!) {
    restorePurchases(input: $input) {
      plan
      status
      expiresAt
    }
  }
`);

export const RedeemPromoCodeMutation = graphql(`
  mutation RedeemPromoCode($code: String!) {
    redeemPromoCode(code: $code) {
      plan
      status
      expiresAt
    }
  }
`);

export const MyInviteQuery = graphql(`
  query MyInvite {
    myInvite {
      code
      link
      rewardDays
      maxRewards
      rewardedCount
      pendingCount
      canApplyCode
      invited
    }
  }
`);

export const ApplyInviteCodeMutation = graphql(`
  mutation ApplyInviteCode($code: String!) {
    applyInviteCode(code: $code) {
      code
      link
      rewardDays
      maxRewards
      rewardedCount
      pendingCount
      canApplyCode
      invited
    }
  }
`);

export const ConsumableProductsQuery = graphql(`
  query ConsumableProducts {
    consumableProducts {
      productId
      kind
      quantity
    }
  }
`);

export const MyBalancesQuery = graphql(`
  query MyBalances {
    myBalances {
      superLikes
      boosts
    }
  }
`);

export const VerifyAppStoreConsumableMutation = graphql(`
  mutation VerifyAppStoreConsumable($signedTransaction: String!) {
    verifyAppStoreConsumable(signedTransaction: $signedTransaction) {
      superLikes
      boosts
    }
  }
`);

export const VerifyPlayConsumableMutation = graphql(`
  mutation VerifyPlayConsumable($productId: String!, $purchaseToken: String!) {
    verifyPlayConsumable(productId: $productId, purchaseToken: $purchaseToken) {
      superLikes
      boosts
    }
  }
`);
