<script setup lang="ts">
import { Check, Heart, MessageCircle, ShieldCheck, Sparkles, Star, User } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import { usePublicSeo } from '~/features/marketing/composables/use-public-seo';

definePageMeta({ layout: 'default' });

const { t } = useI18n();
const localePath = useLocalePath();

usePublicSeo(() => ({ title: t('marketing.tagline'), description: t('marketing.description') }));

/** Each step gets its own colour (mockup section 02): brand, plum, like. */
const steps = [
  { key: 'swipe', icon: Heart, tile: 'bg-brand' },
  { key: 'match', icon: Check, tile: 'bg-plum' },
  { key: 'chat', icon: MessageCircle, tile: 'bg-like-gradient' },
] as const;

const promises = ['block', 'report', 'verified', 'private'] as const;

/** Social-proof dots: decorative tiles in the semantic colours, no stock faces. */
const proofDots = [
  { icon: Heart, tile: 'bg-brand' },
  { icon: Star, tile: 'bg-super-like' },
  { icon: Check, tile: 'bg-plum' },
  { icon: ShieldCheck, tile: 'bg-like' },
] as const;
</script>

<template>
  <div>
    <section class="relative overflow-hidden">
      <div
        class="hf-hero-glow pointer-events-none absolute -top-48 -right-40 size-[38rem]"
        aria-hidden="true"
      />
      <div
        class="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 md:py-20 lg:grid-cols-[1.05fr_0.95fr]"
      >
        <div class="text-center sm:text-left">
          <MarketingDemoNotice class="mb-6" />
          <Chip selected>
            <Sparkles aria-hidden="true" />
            {{ $t('marketing.hero.badge') }}
          </Chip>
          <i18n-t
            keypath="marketing.hero.title"
            tag="h1"
            class="mt-4 font-display text-[2.375rem] leading-[1.1] font-bold text-foreground sm:text-5xl lg:text-6xl"
          >
            <template #highlight>
              <em class="text-brand not-italic">{{ $t('marketing.hero.highlight') }}</em>
            </template>
          </i18n-t>
          <p class="mx-auto mt-5 max-w-md text-lg text-soft-foreground sm:mx-0">
            {{ $t('marketing.subtitle') }}
          </p>

          <div class="mt-7 flex flex-col items-center gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Button as-child variant="primary">
              <NuxtLink :to="ROUTES.auth.signIn">{{ $t('marketing.useOnWeb') }}</NuxtLink>
            </Button>
            <MarketingStoreBadges align="start" />
          </div>

          <div class="mt-7 flex flex-col items-center gap-3 text-13 text-muted-foreground sm:flex-row">
            <div class="flex" aria-hidden="true">
              <span
                v-for="(dot, index) in proofDots"
                :key="index"
                class="flex size-7.5 items-center justify-center rounded-full border-2 border-card text-white"
                :class="[dot.tile, index > 0 && '-ml-2']"
              >
                <component :is="dot.icon" class="size-3.5" />
              </span>
            </div>
            <span>{{ $t('marketing.hero.proof') }}</span>
          </div>
        </div>

        <!-- Product visual: a stacked swipe card with match / super-like badges. -->
        <div
          class="relative mx-auto h-[26rem] w-full max-w-[26rem] sm:h-[29rem]"
          role="img"
          :aria-label="$t('marketing.hero.visualLabel')"
        >
          <div
            class="absolute top-2.5 left-[12%] h-[23rem] w-[16.5rem] -rotate-6 rounded-xl bg-plum shadow-lg sm:h-[26rem] sm:w-[18.75rem]"
          />
          <div
            class="absolute top-7.5 left-[24%] flex h-[23rem] w-[16.5rem] rotate-4 flex-col justify-end overflow-hidden rounded-xl bg-brand shadow-lg sm:h-[26rem] sm:w-[18.75rem]"
          >
            <User
              class="absolute top-[18%] left-1/2 size-40 -translate-x-1/2 text-white/30"
              stroke-width="1.25"
            />
            <div class="relative bg-linear-to-b from-transparent to-black/60 px-4.5 pt-15 pb-4.5 text-white">
              <p class="text-2xl font-extrabold">
                {{ $t('marketing.hero.card.name') }}
                <span class="font-medium">{{ $t('marketing.hero.card.age') }}</span>
              </p>
              <p class="text-13 opacity-90">{{ $t('marketing.hero.card.meta') }}</p>
            </div>
          </div>
          <div
            class="absolute top-[15.5rem] left-0 flex items-center gap-2.5 rounded-2xl bg-card px-3.5 py-2.5 text-13 font-bold text-foreground shadow-md"
          >
            <span class="flex size-7.5 items-center justify-center rounded-[0.625rem] bg-brand text-white">
              <Heart class="size-4 fill-current" />
            </span>
            {{ $t('marketing.hero.match') }}
          </div>
          <div
            class="absolute top-17 right-0 flex items-center gap-2.5 rounded-2xl bg-card px-3.5 py-2.5 text-13 font-bold text-foreground shadow-md"
          >
            <span
              class="flex size-7.5 items-center justify-center rounded-[0.625rem] bg-super-like text-white"
            >
              <Star class="size-4 fill-current" />
            </span>
            {{ $t('marketing.hero.superLike') }}
          </div>
        </div>
      </div>
    </section>

    <section class="mx-auto max-w-6xl px-4 pb-16 sm:px-6" aria-labelledby="how-title">
      <h2 id="how-title" class="text-center font-display text-3xl font-bold text-foreground sm:text-4xl">
        {{ $t('marketing.how.title') }}
      </h2>
      <ol class="mt-8 grid gap-4 md:grid-cols-3">
        <li
          v-for="(step, index) in steps"
          :key="step.key"
          class="rounded-xl border border-border bg-secondary p-5.5"
        >
          <span
            class="flex size-11 items-center justify-center rounded-[0.875rem] text-white"
            :class="step.tile"
          >
            <component :is="step.icon" class="size-5.5" />
          </span>
          <h3 class="mt-3.5 text-base font-bold text-foreground">
            {{ index + 1 }}. {{ $t(`marketing.how.${step.key}.title`) }}
          </h3>
          <p class="mt-1.5 text-sm text-soft-foreground">{{ $t(`marketing.how.${step.key}.body`) }}</p>
        </li>
      </ol>
    </section>

    <section class="mx-auto max-w-6xl px-4 pb-16 sm:px-6" aria-labelledby="safety-title">
      <div
        class="grid gap-8 rounded-xl border border-border bg-card p-6 shadow-sm sm:p-10 md:grid-cols-2 md:items-center"
      >
        <div>
          <span class="flex size-11 items-center justify-center rounded-[0.875rem] bg-plum text-white">
            <ShieldCheck class="size-5.5" />
          </span>
          <h2 id="safety-title" class="mt-4 font-display text-3xl font-bold text-foreground">
            {{ $t('marketing.safety.title') }}
          </h2>
          <p class="mt-3 text-soft-foreground">{{ $t('marketing.safety.body') }}</p>
          <Button as-child variant="link" class="mt-2 h-auto px-0">
            <NuxtLink :to="localePath(ROUTES.public.communityGuidelines)">{{
              $t('marketing.safety.link')
            }}</NuxtLink>
          </Button>
        </div>
        <ul class="space-y-3">
          <li
            v-for="key in promises"
            :key="key"
            class="flex items-start gap-3 rounded-lg bg-secondary px-4 py-3"
          >
            <span
              class="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-like text-white"
              aria-hidden="true"
            >
              <Check class="size-3.5" stroke-width="3" />
            </span>
            <span class="text-sm font-medium text-foreground">{{
              $t(`marketing.safety.promises.${key}`)
            }}</span>
          </li>
        </ul>
      </div>
    </section>

    <section class="mx-auto max-w-6xl px-4 pb-20 text-center sm:px-6">
      <h2 class="font-display text-3xl font-bold text-foreground sm:text-4xl">
        {{ $t('marketing.final.title') }}
      </h2>
      <div class="mt-6">
        <MarketingStoreBadges />
      </div>
    </section>
  </div>
</template>
