<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import { useHead, useI18n } from '#imports';
import { NuxtLink } from '#components';
import SubscriptionsSubscriptionCard from '~/features/subscriptions/components/subscription-card.vue';
import { Button } from '~/shared/ui/button';

/** Settings → Subscription: plan status and where to manage it (WEB-16). */
const { t } = useI18n();
useHead({ title: () => t('subscriptions.title') });
</script>

<template>
  <div class="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 py-6 md:px-8">
    <header class="flex items-center gap-3">
      <Button variant="ghost" size="icon" as-child>
        <NuxtLink :to="ROUTES.app.settings" :aria-label="$t('settings.title')">
          <ArrowLeft class="size-5" />
        </NuxtLink>
      </Button>
      <h1 class="text-2xl font-extrabold">{{ $t('subscriptions.title') }}</h1>
    </header>
    <SubscriptionsSubscriptionCard />
  </div>
</template>
