import { useQuery } from 'villus';
import { MyVerificationStatusDocument } from '~/graphql';

/** PRO-133: my verification state (the selfie itself is taken in the mobile app). */
export function useVerificationStatus() {
  const { data } = useQuery({ query: MyVerificationStatusDocument, cachePolicy: 'network-only' });
  return { verification: computed(() => data.value?.myVerification.verification ?? null) };
}
