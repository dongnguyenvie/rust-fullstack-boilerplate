import { myVerification } from '~/core/api/__generated__/member/moderation/moderation';
import type { MyVerification } from '~/core/api/__generated__/member/models';
import { computed, onMounted, ref } from 'vue';

/** PRO-133: my verification state (the selfie itself is taken in the mobile app). */
export function useVerificationStatus() {
  const verification = ref<MyVerification | null>(null);

  async function refresh() {
    try {
      verification.value = (await myVerification()).verification;
    } catch {
      // The section simply stays hidden when the state cannot be loaded.
    }
  }

  onMounted(refresh);
  return { verification: computed(() => verification.value) };
}
