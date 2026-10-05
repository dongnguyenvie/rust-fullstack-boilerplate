<script setup lang="ts">
import type { Component } from 'vue';

/**
 * Skeleton page: a title plus an empty state, both from i18n. Every route in
 * the skeleton renders one of these until its feature ticket replaces it.
 * `pageKey` names a block under `pages.*` in i18n/locales with `title`,
 * `emptyTitle` and `emptyBody`.
 */
const props = defineProps<{ pageKey: string; icon?: Component; params?: Record<string, string> }>();

const { t } = useI18n();
const title = computed(() => t(`pages.${props.pageKey}.title`, props.params ?? {}));

useHead({ title: () => `${title.value} · ${t('brand.name')}` });
</script>

<template>
  <section class="w-full">
    <h1 class="text-2xl font-extrabold tracking-tight text-foreground">{{ title }}</h1>
    <Card class="mt-6 py-0">
      <SharedEmptyState
        :icon="icon"
        :title="$t(`pages.${pageKey}.emptyTitle`)"
        :description="$t(`pages.${pageKey}.emptyBody`)"
      >
        <slot />
      </SharedEmptyState>
    </Card>
  </section>
</template>
