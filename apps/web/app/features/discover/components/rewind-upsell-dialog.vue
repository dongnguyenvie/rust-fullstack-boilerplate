<script setup lang="ts">
import { SubscriptionsUpsellDialog } from '~/features/subscriptions';

/** Rewind needs Plus or Gold (DIS-51): points to the app (WEB-16). */
const open = defineModel<boolean>('open', { required: true });
</script>

<template>
  <SubscriptionsUpsellDialog v-model:open="open" entry="rewind" />
</template>
