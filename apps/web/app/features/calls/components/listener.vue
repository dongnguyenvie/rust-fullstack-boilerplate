<script setup lang="ts">
import { useCallEvents } from '../composables/use-call-events';
import { useCalls } from '../composables/use-calls';
import CallsCallView from '~/features/calls/components/call-view.vue';
import CallsIncomingDialog from '~/features/calls/components/incoming-dialog.vue';

/**
 * Video calls for the whole member app (CHA-118), mounted once in the app
 * layout next to `ChatListener`: the incoming call dialog over any `/app`
 * page and the call screen, kept current by `useCallEvents`.
 */
const calls = useCalls();
useCallEvents();
</script>

<template>
  <CallsIncomingDialog />
  <CallsCallView
    v-if="calls.session.value"
    :key="calls.session.value.call.id"
    :session="calls.session.value"
  />
</template>
