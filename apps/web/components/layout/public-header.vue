<script setup lang="ts">
import { PUBLIC_NAV, ROUTES } from '~/config/routes';

const route = useRoute();
const localePath = useLocalePath();
</script>

<template>
  <header class="sticky top-0 z-(--z-sticky) border-b border-border bg-card/90 backdrop-blur">
    <div class="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
      <SharedAppLogo :to="localePath(ROUTES.public.home)" />

      <nav class="hidden items-center gap-1 md:flex" :aria-label="$t('nav.public.label')">
        <NuxtLink
          v-for="item in PUBLIC_NAV"
          :key="item.to"
          :to="localePath(item.to)"
          class="rounded-full px-3 py-1.5 text-sm font-semibold transition-colors"
          :class="route.path === localePath(item.to) ? 'text-primary' : 'text-muted-foreground hover:text-foreground'"
        >
          {{ $t(item.labelKey) }}
        </NuxtLink>
      </nav>

      <div class="flex items-center gap-1">
        <SharedLanguageSwitcher />
        <Button as-child class="ml-1 rounded-full">
          <NuxtLink :to="ROUTES.auth.signIn">{{ $t('auth.signIn') }}</NuxtLink>
        </Button>
      </div>
    </div>
  </header>
</template>
