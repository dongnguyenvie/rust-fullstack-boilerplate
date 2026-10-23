<script setup lang="ts">
import { useUnmatch } from '../composables/use-unmatch';
import { useErrorMessage } from '~/core/graphql/composables/use-error-message';
import { pushAlert } from '~/core/shell/alerts-store';
import { Button } from '~/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/shared/ui/dialog';

/**
 * Unmatch after a confirm (MAT-30..32). Silent for the other member; cannot
 * be undone. Emits `unmatched` once the API has ended the match.
 */
const props = defineProps<{ matchId: string; name: string | null | undefined }>();
const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ unmatched: [] }>();

const errorMessage = useErrorMessage('matches');
const { unmatch, pending } = useUnmatch();

async function confirm() {
  const failure = await unmatch(props.matchId);
  if (failure) {
    pushAlert(errorMessage(failure), { status: 'error' });
    return;
  }
  open.value = false;
  emit('unmatched');
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="max-w-sm rounded-xl">
      <DialogHeader>
        <DialogTitle>{{ $t('matches.unmatch.title', { name: name ?? '' }) }}</DialogTitle>
        <DialogDescription>{{ $t('matches.unmatch.body') }}</DialogDescription>
      </DialogHeader>
      <DialogFooter class="gap-2">
        <Button variant="outline" class="rounded-full" :disabled="pending" @click="open = false">
          {{ $t('matches.unmatch.cancel') }}
        </Button>
        <Button variant="destructive" class="rounded-full" :disabled="pending" @click="confirm">
          {{ $t('matches.unmatch.confirm') }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
