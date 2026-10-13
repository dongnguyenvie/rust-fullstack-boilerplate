import { registerEnumType } from '@nestjs/graphql';

/** PRO-160: where the callback sends the member back to. */
export enum OAuthClient {
  MOBILE = 'MOBILE',
  WEB = 'WEB',
}

registerEnumType(OAuthClient, { name: 'OAuthClient', description: 'App that started an account connection (PRO-160)' });
