<script setup lang="ts">
import QRCode from 'qrcode';
import { reportError } from '~/core/analytics/report-error';
import { ref, watchEffect } from 'vue';

/** A QR code for a store link, drawn in the browser as an SVG data URL. */
const props = defineProps<{ url: string; label: string }>();
const src = ref('');

watchEffect(async () => {
  if (!import.meta.client) return;
  try {
    src.value = await QRCode.toDataURL(props.url, { margin: 1, width: 144, errorCorrectionLevel: 'M' });
  } catch (error) {
    reportError(error, 'subscriptions.storeQr');
    src.value = '';
  }
});
</script>

<template>
  <figure v-if="src" class="flex flex-col items-center gap-1">
    <img :src="src" :alt="label" width="96" height="96" class="size-24 rounded-lg bg-white p-1" />
    <figcaption class="text-xs text-muted-foreground">{{ label }}</figcaption>
  </figure>
</template>
