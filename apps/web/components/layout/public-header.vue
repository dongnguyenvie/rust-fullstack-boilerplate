<script setup lang="ts">
import { PUBLIC_NAV, ROUTES } from '~/config/routes';

const route = useRoute();
const localePath = useLocalePath();
</script>

<template>
  <header class="sticky top-0 z-(--z-sticky) border-b border-border bg-background/80 backdrop-blur-md backdrop-saturate-150">
    <div class="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
      <SharedAppLogo :to="localePath(ROUTES.public.home)" />

      <nav class="ml-4 hidden items-center gap-1 md:flex" :aria-label="$t('nav.public.label')">
        <NuxtLink
          v-for="item in PUBLIC_NAV"
          :key="item.to"
          :to="localePath(item.to)"
          class="rounded-full px-3 py-1.5 text-sm font-semibold transition-colors"
          :class="route.path === localePath(item.to) ? 'text-foreground' : 'text-soft-foreground hover:bg-secondary hover:text-foreground'"
        >
          {{ $t(item.labelKey) }}
        </NuxtLink>
      </nav>

      <div class="ml-auto flex items-center gap-2">
        <SharedLanguageSwitcher />
        <Button as-child variant="outline" size="sm">
          <NuxtLink :to="ROUTES.auth.signIn">{{ $t('auth.signIn') }}</NuxtLink>
        </Button>
      </div>
    </div>
  </header>
</template>
