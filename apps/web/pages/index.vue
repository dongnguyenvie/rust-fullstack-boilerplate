<script setup lang="ts">
import { Heart, MessageCircle, ShieldCheck } from 'lucide-vue-next';
import { ROUTES } from '~/config/routes';

const { t } = useI18n();
useHead({ title: () => `${t('brand.name')} · ${t('landing.tagline')}` });

const features = [
  { key: 'swipe', icon: Heart },
  { key: 'match', icon: MessageCircle },
  { key: 'safety', icon: ShieldCheck },
] as const;
</script>

<template>
  <div>
    <section class="mx-auto max-w-6xl px-4 py-16 text-center sm:px-6 sm:py-24">
      <span class="mx-auto flex size-16 items-center justify-center rounded-2xl bg-primary p-3 text-primary-foreground shadow-lg">
        <SharedBrandMark class="size-full" />
      </span>
      <h1 class="mt-6 text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl">{{ $t('landing.title') }}</h1>
      <p class="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">{{ $t('landing.subtitle') }}</p>
      <div class="mt-8 flex flex-wrap justify-center gap-3">
        <Button as-child size="lg" class="rounded-full px-8">
          <NuxtLink :to="ROUTES.auth.signIn">{{ $t('landing.cta') }}</NuxtLink>
        </Button>
        <Button as-child size="lg" variant="outline" class="rounded-full px-8">
          <NuxtLink :to="ROUTES.public.communityGuidelines">{{ $t('nav.public.communityGuidelines') }}</NuxtLink>
        </Button>
      </div>
    </section>

    <section class="mx-auto grid max-w-6xl gap-4 px-4 pb-20 sm:grid-cols-3 sm:px-6">
      <Card v-for="feature in features" :key="feature.key" class="rounded-2xl">
        <CardHeader>
          <span class="flex size-11 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <component :is="feature.icon" class="size-5" />
          </span>
          <CardTitle class="mt-3">{{ $t(`landing.features.${feature.key}.title`) }}</CardTitle>
          <CardDescription>{{ $t(`landing.features.${feature.key}.body`) }}</CardDescription>
        </CardHeader>
      </Card>
    </section>
  </div>
</template>
