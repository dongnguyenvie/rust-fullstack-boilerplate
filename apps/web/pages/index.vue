<script setup lang="ts">
import { Check, Heart, MessageCircle, ShieldCheck } from 'lucide-vue-next';
import { ROUTES } from '~/config/routes';
import { usePublicSeo } from '~/modules/marketing/composables/use-public-seo';

definePageMeta({ layout: 'default' });

const { t } = useI18n();
const localePath = useLocalePath();

usePublicSeo(() => ({ title: t('landing.tagline'), description: t('landing.description') }));

const steps = [
  { key: 'swipe', icon: Heart },
  { key: 'match', icon: Check },
  { key: 'chat', icon: MessageCircle },
] as const;

const promises = ['block', 'report', 'verified', 'private'] as const;
</script>

<template>
  <div>
    <section class="mx-auto max-w-6xl px-4 py-16 text-center sm:px-6 sm:py-24">
      <span class="mx-auto flex size-16 items-center justify-center rounded-2xl bg-primary p-3 text-primary-foreground shadow-lg">
        <SharedBrandMark class="size-full" />
      </span>
      <h1 class="mt-6 text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl">{{ $t('landing.title') }}</h1>
      <p class="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">{{ $t('landing.subtitle') }}</p>

      <div class="mt-8">
        <MarketingStoreBadges />
        <p class="mt-4 text-sm text-muted-foreground">{{ $t('landing.orWeb') }}</p>
        <Button as-child size="lg" variant="outline" class="mt-2 rounded-full px-8">
          <NuxtLink :to="ROUTES.auth.signIn">{{ $t('landing.useOnWeb') }}</NuxtLink>
        </Button>
      </div>
    </section>

    <section class="mx-auto max-w-6xl px-4 pb-16 sm:px-6" aria-labelledby="how-title">
      <h2 id="how-title" class="text-center text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
        {{ $t('landing.how.title') }}
      </h2>
      <ol class="mt-8 grid gap-4 sm:grid-cols-3">
        <li v-for="(step, index) in steps" :key="step.key">
          <Card class="h-full rounded-2xl">
            <CardHeader>
              <span class="flex size-11 items-center justify-center rounded-full bg-accent text-accent-foreground">
                <component :is="step.icon" class="size-5" />
              </span>
              <CardTitle class="mt-3">{{ index + 1 }}. {{ $t(`landing.how.${step.key}.title`) }}</CardTitle>
              <CardDescription>{{ $t(`landing.how.${step.key}.body`) }}</CardDescription>
            </CardHeader>
          </Card>
        </li>
      </ol>
    </section>

    <section class="bg-card py-16" aria-labelledby="safety-title">
      <div class="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 md:grid-cols-2 md:items-center">
        <div>
          <span class="flex size-11 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <ShieldCheck class="size-5" />
          </span>
          <h2 id="safety-title" class="mt-4 text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            {{ $t('landing.safety.title') }}
          </h2>
          <p class="mt-3 text-muted-foreground">{{ $t('landing.safety.body') }}</p>
          <Button as-child variant="link" class="mt-2 px-0">
            <NuxtLink :to="localePath(ROUTES.public.communityGuidelines)">{{ $t('landing.safety.link') }}</NuxtLink>
          </Button>
        </div>
        <ul class="space-y-3">
          <li v-for="key in promises" :key="key" class="flex items-start gap-3">
            <Check class="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
            <span class="text-foreground">{{ $t(`landing.safety.promises.${key}`) }}</span>
          </li>
        </ul>
      </div>
    </section>

    <section class="mx-auto max-w-6xl px-4 py-16 text-center sm:px-6">
      <h2 class="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">{{ $t('landing.final.title') }}</h2>
      <div class="mt-6">
        <MarketingStoreBadges />
      </div>
    </section>
  </div>
</template>
