<script setup lang="ts">
import { usePublicSeo } from '~/modules/marketing/composables/use-public-seo';

definePageMeta({ layout: 'default' });

const { t } = useI18n();
usePublicSeo(() => ({ title: t('pages.support.title'), description: t('support.description') }));

const faq = ['account', 'safety', 'delete', 'report'] as const;
</script>

<template>
  <div class="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
    <h1 class="font-display text-3xl font-bold text-foreground sm:text-4xl">{{ $t('pages.support.title') }}</h1>
    <p class="mt-3 text-muted-foreground">{{ $t('support.intro') }}</p>

    <Card class="mt-8 rounded-2xl">
      <CardContent>
        <SupportRequestForm />
      </CardContent>
    </Card>

    <section class="mt-12" :aria-labelledby="'faq-title'">
      <h2 id="faq-title" class="font-display text-2xl font-bold text-foreground">{{ $t('support.faq.title') }}</h2>
      <p class="mt-1 text-sm text-muted-foreground">{{ $t('support.faq.placeholder') }}</p>
      <div class="mt-4 divide-y divide-border rounded-2xl border border-border bg-card">
        <details v-for="key in faq" :key="key" class="group px-5 py-4">
          <summary class="cursor-pointer list-none font-semibold text-foreground marker:hidden">
            {{ $t(`support.faq.items.${key}.q`) }}
          </summary>
          <p class="mt-2 text-sm leading-6 text-muted-foreground">{{ $t(`support.faq.items.${key}.a`) }}</p>
        </details>
      </div>
    </section>
  </div>
</template>
