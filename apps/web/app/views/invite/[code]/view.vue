<script setup lang="ts">
import { ROUTES } from '~/core/navigation/routes';
import { computed } from 'vue';
import { useHead, useI18n } from '#imports';
import { NuxtLink } from '#components';
import { Button } from '~/shared/ui/button';

const props = defineProps<{ code: string }>();
const { t } = useI18n();
const code = computed(() =>
  props.code
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 16),
);
useHead({ title: () => t('subscriptions.invite.landing.title') });
</script>

<template>
  <main
    class="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-6 px-4 text-center"
  >
    <h1 class="font-display text-3xl font-bold">{{ $t('subscriptions.invite.landing.title') }}</h1>
    <p class="text-muted-foreground">{{ $t('subscriptions.invite.landing.body') }}</p>
    <p class="rounded-xl bg-muted px-6 py-3 font-mono text-2xl font-semibold tracking-widest">{{ code }}</p>
    <Button variant="primary" size="lg" as-child>
      <NuxtLink :to="{ path: ROUTES.app.invite, query: { code } }">{{
        $t('subscriptions.invite.landing.continue')
      }}</NuxtLink>
    </Button>
  </main>
</template>
