import { graphql } from '@/graphql';

export const AppStatusQuery = graphql(`
  query AppStatus($platform: DevicePlatform!, $version: String!) {
    appStatus(platform: $platform, version: $version) {
      forceUpdate
      softUpdate
      storeUrl
      maintenance {
        enabled
        messageEn
        messageVi
        endsAt
      }
    }
  }
`);
