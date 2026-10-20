import { useMutation } from 'villus';
import {
  FacebookTokenKind,
  LinkAppleIdentityDocument,
  LinkFacebookIdentityDocument,
  LinkGoogleIdentityDocument,
  type LinkAppleIdentityInput,
} from '~/graphql';
import { operationFailure, type ApiFailure } from '~/core/graphql/graphql-errors';

/** ACC-21, ACC-106: links a Google, Apple or Facebook identity to the signed-in account from a provider token. */
export function useIdentityLinks() {
  const google = useMutation(LinkGoogleIdentityDocument);
  const apple = useMutation(LinkAppleIdentityDocument);
  const facebook = useMutation(LinkFacebookIdentityDocument);

  const failureOf = ({ error }: { error: Parameters<typeof operationFailure>[0] | null }) =>
    error ? operationFailure(error) : null;

  const linkGoogle = async (idToken: string): Promise<ApiFailure | null> =>
    failureOf(await google.execute({ input: { idToken } }));
  const linkApple = async (input: LinkAppleIdentityInput): Promise<ApiFailure | null> =>
    failureOf(await apple.execute({ input }));
  const linkFacebook = async (token: string): Promise<ApiFailure | null> =>
    failureOf(await facebook.execute({ input: { token, kind: FacebookTokenKind.ACCESS_TOKEN } }));

  return {
    linkGoogle,
    linkApple,
    linkFacebook,
    appleBusy: apple.isFetching,
    facebookBusy: facebook.isFetching,
  };
}
