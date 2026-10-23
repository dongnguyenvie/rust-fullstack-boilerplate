<script setup lang="ts">
import { Check } from 'lucide-vue-next';
import { useStoreLinks } from '~/features/marketing/composables/use-store-links';
import MarketingStoreBadges from '~/features/marketing/components/store-badges.vue';
import SubscriptionsStoreQr from '~/features/subscriptions/components/store-qr.vue';

/**
 * What Plus and Gold unlock and where to get the app (WEB-16): store badges
 * everywhere, a QR code to each store on desktop. No prices, no checkout.
 * The tiers sit side by side only when the panel itself is wide enough
 * (container query), so a dialog stacks them and the subscription page does not.
 * The "scan a code" line shows only next to a QR code.
 */
const stores = useStoreLinks().filter((store) => store.url);

const PERK_COUNT = { plus: 4, gold: 4, platinum: 3 } as const;

/** Tier accents (mockup section 01): plum for Plus, gold for Gold, ink-neutral for Platinum. */
const TIER_LOOK = {
  plus: { card: 'border-plum-100 bg-plum-50', check: 'text-primary' },
  gold: { card: 'border-gold/45 bg-gold/10', check: 'text-gold' },
  platinum: { card: 'border-border bg-secondary', check: 'text-soft-foreground' },
} as const;
</script>

<template>
  <div class="@container flex flex-col gap-4 text-left">
    <div class="grid gap-3 @2xl:grid-cols-3">
      <section
        v-for="tier in ['plus', 'gold', 'platinum'] as const"
        :key="tier"
        class="rounded-lg border p-4"
        :class="TIER_LOOK[tier].card"
      >
        <h3 class="mb-2 font-extrabold">{{ $t(`subscriptions.tiers.${tier}.name`) }}</h3>
        <ul class="flex flex-col gap-1.5 text-sm">
          <li v-for="index in PERK_COUNT[tier]" :key="index" class="flex gap-2">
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
        :label="$t(`marketing.stores.${store.key}.name`)"
      />
    </div>
    <p class="text-center text-xs text-muted-foreground">
      <span v-if="stores.length" class="hidden md:inline">{{ $t('subscriptions.upsell.scan') }} </span>
      {{ $t('subscriptions.upsell.appOnly') }}
    </p>
  </div>
</template>
