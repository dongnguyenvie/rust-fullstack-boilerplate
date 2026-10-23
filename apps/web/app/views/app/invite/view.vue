<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import { useHead, useI18n } from '#imports';
import { NuxtLink } from '#components';
import SubscriptionsInvitePanel from '~/features/subscriptions/components/invite-panel.vue';
import { Button } from '~/shared/ui/button';

/** Invite a friend: link, progress and entering a friend's code (SUB-36). */
const { t } = useI18n();
useHead({ title: () => t('subscriptions.invite.title') });
</script>

<template>
  <div class="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 py-6 md:px-8">
    <header class="flex items-center gap-3">
      <Button variant="ghost" size="icon" as-child>
        <NuxtLink :to="ROUTES.app.settings" :aria-label="$t('settings.title')">
          <ArrowLeft class="size-5" />
        </NuxtLink>
      </Button>
      <h1 class="text-2xl font-extrabold">{{ $t('subscriptions.invite.title') }}</h1>
    </header>
    <SubscriptionsInvitePanel />
  </div>
</template>
