<script setup lang="ts">
import { Wrench } from 'lucide-vue-next';
import { APP_ROUTES_PREFIX, ROUTES } from '~/config/routes';
import { fetchMaintenance, type MaintenanceState } from '~/modules/marketing/composables/use-maintenance';
import { usePublicSeo } from '~/modules/marketing/composables/use-public-seo';
import { useSessionStore } from '~/modules/session/session-store';

definePageMeta({ layout: 'default' });

const RETRY_MS = 30_000;

const { t, locale } = useI18n();
const route = useRoute();
const session = useSessionStore();

usePublicSeo(() => ({ title: t('maintenance.title'), description: t('maintenance.body'), noindex: true }));

const state = ref<MaintenanceState | null>(null);
const message = computed(() => (locale.value === 'vi' ? state.value?.messageVi : state.value?.messageEn) || t('maintenance.body'));
const endsAt = computed(() =>
  state.value?.endsAt ? new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(state.value.endsAt)) : null,
);

// The member app comes back on its own: ask every 30 s and return when it is over.
async function check() {
  state.value = await fetchMaintenance();
  if (!state.value) {
    // WEB-12f: back to the app path the member was sent from; otherwise the app
    // for a signed-in member and the home page for anyone else.
    const from = typeof route.query.from === 'string' && route.query.from.startsWith(`${APP_ROUTES_PREFIX}/`) ? route.query.from : null;
    await navigateTo(from ?? (session.status === 'signedIn' ? ROUTES.app.discover : ROUTES.public.home), { replace: true });
  }
}

const timer = ref<ReturnType<typeof setInterval>>();
onMounted(() => {
  void check();
  timer.value = setInterval(check, RETRY_MS);
});
onUnmounted(() => clearInterval(timer.value));
</script>

<template>
  <section class="mx-auto w-full max-w-xl px-4 py-16 sm:px-6">
    <Card class="rounded-2xl">
      <SharedEmptyState :icon="Wrench" :title="$t('maintenance.title')" :description="message">
        <p v-if="endsAt" class="text-sm text-muted-foreground">{{ $t('maintenance.until', { date: endsAt }) }}</p>
      </SharedEmptyState>
    </Card>
  </section>
</template>
