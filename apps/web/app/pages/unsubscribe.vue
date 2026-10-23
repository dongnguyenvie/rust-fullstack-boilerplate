<script setup lang="ts">
import { CheckCircle2 } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import { ErrorCode } from '@repo/core';
import type { ApiFailure } from '~/core/graphql/graphql-errors';
import { useErrorMessage } from '~/core/graphql/composables/use-error-message';
import { unsubscribeMarketingEmail } from '~/features/marketing/unsubscribe-api';
import { usePublicSeo } from '~/features/marketing/composables/use-public-seo';

/**
 * Marketing email opt-out from the footer link (notifications.md MKT-15): no sign-in, the signed
 * token is the proof. A button confirms, so mail scanners that open links do not unsubscribe anyone.
 */
definePageMeta({ layout: 'default' });

const { t } = useI18n();
const route = useRoute();
const localePath = useLocalePath();
usePublicSeo(() => ({
  title: t('marketing.unsubscribe.title'),
  description: t('marketing.unsubscribe.intro'),
}));
useHead({ meta: [{ name: 'robots', content: 'noindex' }] });

const token = computed(() => (typeof route.query.token === 'string' ? route.query.token : ''));
const state = ref<'idle' | 'busy' | 'done' | 'invalid'>(token.value ? 'idle' : 'invalid');
const failure = ref<ApiFailure | null>(null);
const errorMessage = useErrorMessage('marketing.unsubscribe');

async function confirm() {
  state.value = 'busy';
  failure.value = null;
  failure.value = await unsubscribeMarketingEmail(token.value);
  if (!failure.value) state.value = 'done';
  else state.value = failure.value.code === ErrorCode.INVALID_UNSUBSCRIBE_TOKEN ? 'invalid' : 'idle';
}
</script>

<template>
  <div class="mx-auto w-full max-w-xl px-4 py-10 sm:px-6 sm:py-14">
    <h1 class="font-display text-3xl font-bold text-foreground">{{ $t('marketing.unsubscribe.title') }}</h1>
    <Card class="mt-8">
      <CardContent class="space-y-4">
        <template v-if="state === 'done'">
          <div class="flex items-start gap-3">
            <CheckCircle2 class="mt-0.5 size-5 shrink-0 text-primary" />
            <p>{{ $t('marketing.unsubscribe.done') }}</p>
          </div>
          <p class="text-sm text-muted-foreground">{{ $t('marketing.unsubscribe.doneHint') }}</p>
        </template>
        <p v-else-if="state === 'invalid'" class="text-destructive">
          {{ $t('marketing.unsubscribe.invalid') }}
        </p>
        <template v-else>
          <p>{{ $t('marketing.unsubscribe.intro') }}</p>
          <p v-if="failure" class="text-sm text-destructive">{{ errorMessage(failure) }}</p>
          <Button variant="primary" :disabled="state === 'busy'" @click="confirm">
            <SharedSpinner v-if="state === 'busy'" />
            {{ $t('marketing.unsubscribe.confirm') }}
          </Button>
        </template>
        <NuxtLink
          :to="localePath(ROUTES.public.home)"
          class="block text-sm text-muted-foreground hover:underline"
          >{{ $t('marketing.unsubscribe.home') }}</NuxtLink
        >
      </CardContent>
    </Card>
  </div>
</template>
