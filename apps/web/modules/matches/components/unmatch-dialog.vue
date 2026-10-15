<script setup lang="ts">
import { useItsAMatch } from '../composables/use-its-a-match';
import { ErrorCode } from '@repo/core';
import { useMutation } from 'villus';
import { UnmatchDocument } from '~/graphql';
import { operationFailure } from '~/core/graphql/graphql-errors';
import { useErrorMessage } from '~/core/graphql/composables/use-error-message';

/**
 * Unmatch after a confirm (MAT-30..32). Silent for the other member; cannot
 * be undone. Emits `unmatched` once the API has ended the match.
 */
const props = defineProps<{ matchId: string; name: string | null | undefined }>();
const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ unmatched: [] }>();

const errorMessage = useErrorMessage('matches');
const unmatch = useMutation(UnmatchDocument);
const itsAMatch = useItsAMatch();

async function confirm() {
  const { error } = await unmatch.execute({ input: { matchId: props.matchId } });
  // NOT_FOUND: already ended (by the other member, or in another tab) — the outcome is the same.
  const failure = error && operationFailure(error);
  if (failure && failure.code !== ErrorCode.NOT_FOUND) {
    pushAlert(errorMessage(failure), { status: 'error' });
    return;
  }
  open.value = false;
  itsAMatch.removed(props.matchId);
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
        <Button variant="outline" class="rounded-full" :disabled="unmatch.isFetching.value" @click="open = false">
          {{ $t('matches.unmatch.cancel') }}
        </Button>
        <Button variant="destructive" class="rounded-full" :disabled="unmatch.isFetching.value" @click="confirm">
          {{ $t('matches.unmatch.confirm') }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
