import { useQuery } from 'villus';
import { MyVerificationDocument } from '~/graphql';
import { computed } from 'vue';

/** PRO-133: my verification state (the selfie itself is taken in the mobile app). */
export function useVerificationStatus() {
  const { data } = useQuery({ query: MyVerificationDocument });
  return { verification: computed(() => data.value?.myVerification.verification ?? null) };
}
