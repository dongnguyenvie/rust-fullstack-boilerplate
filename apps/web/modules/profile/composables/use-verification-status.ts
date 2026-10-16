import { useQuery } from 'villus';
import { MyVerificationDocument } from '~/graphql';

/** PRO-133: my verification state (the selfie itself is taken in the mobile app). */
export function useVerificationStatus() {
  const { data } = useQuery({ query: MyVerificationDocument, cachePolicy: 'network-only' });
  return { verification: computed(() => data.value?.myVerification.verification ?? null) };
}
