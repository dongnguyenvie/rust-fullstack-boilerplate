<script setup lang="ts">
import { VERIFICATION_REJECT_REASONS } from '~/features/admin/admin-moderation';
import { Button } from '~/shared/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '~/shared/ui/dialog';

/** Pick the rejection reason (MOD-65): click, or press its number. */
const emit = defineEmits<{ reject: [reason: string] }>();
const open = defineModel<boolean>('open', { required: true });

function onKey(event: KeyboardEvent) {
  if (!/^[1-9]$/.test(event.key)) return;
  const reason = VERIFICATION_REJECT_REASONS[Number(event.key) - 1];
  if (!reason) return;
  event.preventDefault();
  choose(reason);
}

function choose(reason: string) {
  open.value = false;
  emit('reject', reason);
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="max-w-sm" @keydown="onKey">
      <DialogHeader>
        <DialogTitle>{{ $t('admin.queues.verification.rejectTitle') }}</DialogTitle>
        <DialogDescription>{{ $t('admin.queues.verification.rejectIntro') }}</DialogDescription>
      </DialogHeader>
      <div class="grid gap-1">
        <Button
          v-for="(reason, index) in VERIFICATION_REJECT_REASONS"
          :key="reason"
          variant="ghost"
          class="justify-start"
          @click="choose(reason)"
        >
          <kbd class="mr-2 rounded border px-1.5 font-mono text-xs text-muted-foreground">{{
            index + 1
          }}</kbd>
          {{ $t(`admin.queues.verification.reasons.${reason}`) }}
        </Button>
      </div>
    </DialogContent>
  </Dialog>
</template>
