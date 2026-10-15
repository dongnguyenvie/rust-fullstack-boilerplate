import type { Client } from 'urql';
import { MeDocument, MyIdentitiesDocument } from '@/graphql';

/** After a change to a sign-in method: the email on `me` and the identity list. */
export const reloadAccount = (client: Client) =>
  Promise.all([
    client.query(MeDocument, {}, { requestPolicy: 'network-only' }).toPromise(),
    client.query(MyIdentitiesDocument, {}, { requestPolicy: 'network-only' }).toPromise(),
  ]);
