import { useState } from 'react';
import { useClient } from 'urql';
import { fail, ok, readApiError, type Result } from '@/core/graphql';
import { getAppleCredential, getFacebookCredential, getGoogleIdToken } from '@/features/auth';
import { reportError } from '@/core/observability';
import {
  LinkAppleIdentityDocument,
  LinkFacebookIdentityDocument,
  LinkGoogleIdentityDocument,
  UnlinkIdentityDocument,
} from '@/graphql';
import { reloadAccount } from '../reload-account';

/** ACC-21, ACC-22, ACC-106: link Google / Apple / Facebook with the native sheet, unlink while another method remains. */
export function useIdentities() {
  const client = useClient();
  const [pending, setPending] = useState<string | null>(null);
  const reload = () => reloadAccount(client);

  async function run(key: string, work: () => Promise<Result | null>): Promise<Result | null> {
    setPending(key);
    try {
      const result = await work();
      if (result?.ok) await reload();
      return result;
    } catch (e) {
      reportError(e, 'settings.identities');
      return fail({ code: 'SOCIAL_FAILED' });
    } finally {
      setPending(null);
    }
  }

  const linkGoogle = () =>
    run('GOOGLE', async () => {
      const idToken = await getGoogleIdToken();
      if (!idToken) return null;
      const { data, error } = await client
        .mutation(LinkGoogleIdentityDocument, { input: { idToken } })
        .toPromise();
      return data ? ok() : fail(readApiError(error));
    });

  const linkFacebook = () =>
    run('FACEBOOK', async () => {
      const credential = await getFacebookCredential();
      if (!credential) return null;
      const { data, error } = await client
        .mutation(LinkFacebookIdentityDocument, {
          input: { token: credential.token, kind: credential.kind, nonce: credential.nonce },
        })
        .toPromise();
      return data ? ok() : fail(readApiError(error));
    });

  const linkApple = () =>
    run('APPLE', async () => {
      const credential = await getAppleCredential();
      if (!credential) return null;
      const { data, error } = await client
        .mutation(LinkAppleIdentityDocument, {
          input: {
            identityToken: credential.idToken,
            rawNonce: credential.rawNonce,
            authorizationCode: credential.authorizationCode,
          },
        })
        .toPromise();
      return data ? ok() : fail(readApiError(error));
    });

  const unlink = (id: string) =>
    run(id, async () => {
      const { data, error } = await client.mutation(UnlinkIdentityDocument, { input: { id } }).toPromise();
      return data?.unlinkIdentity ? ok() : fail(readApiError(error));
    });

  return { linkGoogle, linkApple, linkFacebook, unlink, pending };
}
