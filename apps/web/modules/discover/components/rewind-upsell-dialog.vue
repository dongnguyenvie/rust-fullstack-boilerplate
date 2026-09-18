<script setup lang="ts">
import { RotateCcw } from 'lucide-vue-next';

/**
 * Rewind needs Plus or Gold (DIS-51). The web only shows subscription status,
 * so this points to the app; the subscriptions ticket (M5) fills in the offer.
 */
const open = defineModel<boolean>('open', { required: true });
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="max-w-sm rounded-2xl text-center">
      <DialogHeader class="items-center text-center sm:text-center">
        <span class="mb-2 flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
          <RotateCcw class="size-7" />
        </span>
        <DialogTitle>{{ $t('discover.rewindUpsell.title') }}</DialogTitle>
        <DialogDescription>{{ $t('discover.rewindUpsell.body') }}</DialogDescription>
      </DialogHeader>
      <DialogFooter class="sm:justify-center">
        <Button class="rounded-full" @click="open = false">{{ $t('discover.rewindUpsell.ok') }}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
