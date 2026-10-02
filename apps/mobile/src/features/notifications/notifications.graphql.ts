import { graphql } from '@/graphql';

export const RegisterPushTokenMutation = graphql(`
  mutation RegisterPushToken($token: String!, $deviceId: String!, $platform: DevicePlatform!) {
    registerPushToken(token: $token, deviceId: $deviceId, platform: $platform)
  }
`);

export const UnregisterPushTokenMutation = graphql(`
  mutation UnregisterPushToken($token: String!) {
    unregisterPushToken(token: $token)
  }
`);

export const NotificationPreferencesQuery = graphql(`
  query NotificationPreferences {
    notificationPreferences {
      newMatch
      newMessage
      superLike
      accountUpdates
    }
  }
`);

export const UpdateNotificationPreferencesMutation = graphql(`
  mutation UpdateNotificationPreferences($input: UpdateNotificationPreferencesInput!) {
    updateNotificationPreferences(input: $input) {
      newMatch
      newMessage
      superLike
      accountUpdates
    }
  }
`);

export const MarketingEmailConsentQuery = graphql(`
  query MarketingEmailConsent {
    marketingEmailConsent {
      optIn
      changedAt
    }
  }
`);

export const SetMarketingEmailOptInMutation = graphql(`
  mutation SetMarketingEmailOptIn($optIn: Boolean!, $source: MemberConsentSource!) {
    setMarketingEmailOptIn(optIn: $optIn, source: $source) {
      optIn
      changedAt
    }
  }
`);
