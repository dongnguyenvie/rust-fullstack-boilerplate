<script setup lang="ts">
import { Check } from 'lucide-vue-next';

/**
 * What Plus and Gold unlock and where to get the app (WEB-16): store badges
 * everywhere, a QR code to each store on desktop. No prices, no checkout.
 */
const config = useRuntimeConfig();
const stores = computed(() =>
  [
    { key: 'appStore', url: String(config.public.appStoreUrl ?? '') },
    { key: 'playStore', url: String(config.public.playStoreUrl ?? '') },
  ].filter((store) => store.url),
);

/** Tier accents (mockup section 01): plum for Plus, gold for Gold, ink-neutral for Platinum. */
const TIER_LOOK = {
  plus: { card: 'border-plum-100 bg-plum-50', check: 'text-primary' },
  gold: { card: 'border-gold/45 bg-gold/10', check: 'text-gold' },
  platinum: { card: 'border-border bg-secondary', check: 'text-soft-foreground' },
} as const;
</script>

<template>
  <div class="flex flex-col gap-4 text-left">
    <div class="grid gap-3 sm:grid-cols-3">
      <section v-for="tier in ['plus', 'gold', 'platinum'] as const" :key="tier" class="rounded-lg border p-4" :class="TIER_LOOK[tier].card">
        <h3 class="mb-2 font-extrabold">{{ $t(`subscriptions.tiers.${tier}.name`) }}</h3>
        <ul class="flex flex-col gap-1.5 text-sm">
          <li v-for="index in tier === 'plus' ? 3 : tier === 'gold' ? 4 : 3" :key="index" class="flex gap-2">
            <Check class="mt-0.5 size-4 shrink-0" :class="TIER_LOOK[tier].check" aria-hidden="true" />
            {{ $t(`subscriptions.tiers.${tier}.perk${index}`) }}
          </li>
        </ul>
      </section>
    </div>
    <MarketingStoreBadges />
    <div v-if="stores.length" class="hidden justify-center gap-6 md:flex">
      <SubscriptionsStoreQr
        v-for="store in stores"
        :key="store.key"
        :url="store.url"
        :label="$t(`landing.stores.${store.key}.name`)"
      />
    </div>
    <p class="text-center text-xs text-muted-foreground">{{ $t('subscriptions.upsell.scan') }}</p>
  </div>
</template>
