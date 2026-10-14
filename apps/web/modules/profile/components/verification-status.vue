<script setup lang="ts">
import { BadgeCheck } from 'lucide-vue-next';
import { useQuery } from 'villus';
import { MyVerificationStatusDocument, MemberVerificationStatus } from '~/graphql';

/** PRO-133: web shows the verification state only; the selfie is taken in the mobile app. */
const { data } = useQuery({ query: MyVerificationStatusDocument, cachePolicy: 'network-only' });
const verification = computed(() => data.value?.myVerification.verification ?? null);
const state = computed(() => {
  const value = verification.value;
  if (!value) return null;
  if (value.badge) return 'verified';
  return value.status === MemberVerificationStatus.PENDING ? 'pending' : 'unverified';
});
</script>

<template>
  <div v-if="state" class="flex items-start gap-3 rounded-lg bg-muted p-3 text-sm">
    <BadgeCheck class="mt-0.5 size-5 shrink-0" :class="state === 'verified' ? 'fill-super-like text-white' : 'text-muted-foreground'" />
    <div>
      <p class="font-medium">{{ $t(`profile.verification.${state}.title`) }}</p>
      <p class="text-muted-foreground">{{ $t(`profile.verification.${state}.body`) }}</p>
    </div>
  </div>
</template>
