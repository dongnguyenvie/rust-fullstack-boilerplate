<script setup lang="ts">
import { CheckCircle2, Loader2 } from 'lucide-vue-next';
import { ROUTES } from '~/config/routes';
import { UnsubscribeMarketingEmailDocument } from '~/graphql/graphql';
import { publicQuery } from '~/modules/marketing/public-api';
import { usePublicSeo } from '~/modules/marketing/composables/use-public-seo';

/**
 * Marketing email opt-out from the footer link (notifications.md MKT-15): no sign-in, the signed
 * token is the proof. A button confirms, so mail scanners that open links do not unsubscribe anyone.
 */
definePageMeta({ layout: 'default' });

const { t } = useI18n();
const route = useRoute();
const localePath = useLocalePath();
usePublicSeo(() => ({ title: t('pages.unsubscribe.title'), description: t('unsubscribe.intro') }));
useHead({ meta: [{ name: 'robots', content: 'noindex' }] });

const token = computed(() => (typeof route.query.token === 'string' ? route.query.token : ''));
const state = ref<'idle' | 'busy' | 'done' | 'invalid' | 'failed'>(token.value ? 'idle' : 'invalid');

async function confirm() {
  state.value = 'busy';
  try {
    await publicQuery(UnsubscribeMarketingEmailDocument, { token: token.value });
    state.value = 'done';
  } catch (error) {
    state.value = (error as { code?: string | null }).code === 'INVALID_UNSUBSCRIBE_TOKEN' ? 'invalid' : 'failed';
  }
}
</script>

<template>
  <div class="mx-auto w-full max-w-xl px-4 py-10 sm:px-6 sm:py-14">
    <h1 class="font-display text-3xl font-bold text-foreground">{{ $t('pages.unsubscribe.title') }}</h1>
    <Card class="mt-8 rounded-2xl">
      <CardContent class="space-y-4">
        <template v-if="state === 'done'">
          <div class="flex items-start gap-3">
            <CheckCircle2 class="mt-0.5 size-5 shrink-0 text-primary" />
            <p>{{ $t('unsubscribe.done') }}</p>
          </div>
          <p class="text-sm text-muted-foreground">{{ $t('unsubscribe.doneHint') }}</p>
        </template>
        <p v-else-if="state === 'invalid'" class="text-destructive">{{ $t('unsubscribe.invalid') }}</p>
        <template v-else>
          <p>{{ $t('unsubscribe.intro') }}</p>
          <p v-if="state === 'failed'" class="text-sm text-destructive">{{ $t('unsubscribe.failed') }}</p>
          <Button variant="primary" :disabled="state === 'busy'" @click="confirm">
            <Loader2 v-if="state === 'busy'" class="size-4 animate-spin" />
            {{ $t('unsubscribe.confirm') }}
          </Button>
        </template>
        <NuxtLink :to="localePath(ROUTES.public.home)" class="block text-sm text-muted-foreground hover:underline">{{ $t('unsubscribe.home') }}</NuxtLink>
      </CardContent>
    </Card>
  </div>
</template>
