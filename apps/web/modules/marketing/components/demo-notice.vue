<script setup lang="ts">
/**
 * Landing-page notice for demo deployments: not a live service, and who hands out the sign-in
 * code (OTP mail goes to a catch-all inbox). Renders nothing unless the demo contact is configured.
 */
import { FlaskConical } from 'lucide-vue-next';
import { useDemoNotice } from '../composables/use-demo-notice';

const demo = useDemoNotice();
</script>

<template>
  <div
    v-if="demo"
    role="note"
    class="flex items-start gap-3 rounded-lg border border-border bg-secondary px-4 py-3 text-left text-sm text-foreground"
  >
    <FlaskConical class="mt-0.5 size-4.5 shrink-0 text-brand" aria-hidden="true" />
    <p>
      <span class="font-bold">{{ $t('marketing.demo.label') }}</span>
      {{ ' ' }}
      <i18n-t keypath="marketing.demo.body" tag="span">
        <template #contact>
          <span class="font-semibold">{{ demo.name }}</span>
          <template v-if="demo.email">
            (<a :href="`mailto:${demo.email}`" class="font-semibold text-brand underline">{{ demo.email }}</a
            >)
          </template>
        </template>
      </i18n-t>
    </p>
  </div>
</template>
