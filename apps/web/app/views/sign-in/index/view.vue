<script setup lang="ts">
import { ROUTES } from '~/core/navigation/routes';
import type { CodeChallenge } from '~/features/auth/auth-types';
import { useSocialProviders } from '~/features/auth/composables/use-social-providers';
import { ref } from 'vue';
import { useHead, useI18n } from '#imports';
import { NuxtLink } from '#components';
import AuthCard from '~/features/auth/components/auth-card.vue';
import AuthCodeStep from '~/features/auth/components/code-step.vue';
import AuthEmailStep from '~/features/auth/components/email-step.vue';
import AuthLegalNote from '~/features/auth/components/legal-note.vue';
import AuthPhoneStep from '~/features/auth/components/phone-step.vue';
import AuthProviderButtons from '~/features/auth/components/provider-buttons.vue';
import { Separator } from '~/shared/ui/separator';

const { t } = useI18n();
useHead({ title: () => t('auth.signInTitle') });

/** Email first, then the code sent to it (ACC-122). */
const challenge = ref<CodeChallenge | null>(null);
const lastEmail = ref('');
/** ACC-150: the phone form replaces the email form until the member goes back. */
const usePhone = ref(false);
/** The "or" divider only separates two things: social buttons and the email / phone form. */
const providers = useSocialProviders();

function onSent(next: CodeChallenge) {
  if ('email' in next) lastEmail.value = next.email;
  challenge.value = next;
}
</script>

<template>
  <AuthCard
    :title="challenge ? $t('auth.code.title') : $t('auth.signInTitle')"
    :subtitle="challenge ? undefined : $t('auth.subtitle')"
    :mark="challenge ? 'plum' : 'brand'"
  >
    <AuthCodeStep v-if="challenge" :challenge="challenge" @back="challenge = null" @resent="onSent" />
    <div v-else class="flex flex-col">
      <AuthProviderButtons />
      <div
        v-if="providers.any"
        class="my-5.5 flex items-center gap-3.5 text-xs font-bold tracking-[0.08em] text-muted-foreground uppercase"
      >
        <Separator class="flex-1" />
        <span>{{ $t('auth.or') }}</span>
        <Separator class="flex-1" />
      </div>
      <AuthPhoneStep v-if="usePhone" @sent="onSent" />
      <AuthEmailStep v-else :initial-email="lastEmail" @sent="onSent" />
      <button
        type="button"
        class="mx-auto mt-4 rounded-full px-2 text-sm font-bold text-primary hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/45 focus-visible:outline-none"
        @click="usePhone = !usePhone"
      >
        {{ usePhone ? $t('auth.phone.useEmail') : $t('auth.phone.usePhone') }}
      </button>
    </div>
    <template #footer>
      <AuthLegalNote />
      <!-- ACC-46: no other identity, no self-service recovery. -->
      <NuxtLink
        :to="ROUTES.public.support"
        class="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
      >
        {{ $t('auth.troubleSigningIn') }}
      </NuxtLink>
    </template>
  </AuthCard>
</template>
