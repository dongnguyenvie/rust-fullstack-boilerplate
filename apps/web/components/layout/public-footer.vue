<script setup lang="ts">
import { PUBLIC_FOOTER_LINKS } from '~/config/routes';

const year = new Date().getFullYear();
const localePath = useLocalePath();
</script>

<template>
  <footer class="border-t border-border bg-card">
    <div class="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <p class="text-sm text-muted-foreground">{{ $t('footer.copyright', { year }) }}</p>
      <nav :aria-label="$t('footer.label')">
        <ul class="flex flex-wrap gap-x-5 gap-y-2">
          <li v-for="link in PUBLIC_FOOTER_LINKS" :key="link.to">
            <NuxtLink :to="localePath(link.to)" class="text-sm text-muted-foreground hover:text-foreground">
              {{ $t(link.labelKey) }}
            </NuxtLink>
          </li>
        </ul>
      </nav>
    </div>
  </footer>
</template>
