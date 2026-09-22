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
