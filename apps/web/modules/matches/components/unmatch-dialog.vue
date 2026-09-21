<script setup lang="ts">
import { useMutation } from 'villus';
import { UnmatchDocument } from '~/graphql/graphql';
import { operationFailure } from '~/modules/auth/auth-errors';
import { pushAlert } from '~/stores/alerts-store';

/**
 * Unmatch after a confirm (MAT-30..32). Silent for the other member; cannot
 * be undone. Emits `unmatched` once the API has ended the match.
 */
const props = defineProps<{ matchId: string; name: string | null | undefined }>();
const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ unmatched: [] }>();

const { t } = useI18n();
const unmatch = useMutation(UnmatchDocument);
const itsAMatch = useItsAMatch();

async function confirm() {
  const { error } = await unmatch.execute({ matchId: props.matchId });
  // NOT_FOUND: already ended (by the other member, or in another tab) — the outcome is the same.
  if (error && operationFailure(error).code !== 'NOT_FOUND') {
    pushAlert(t('matches.unmatch.failed'), { status: 'error' });
    return;
  }
  open.value = false;
  itsAMatch.removed(props.matchId);
  emit('unmatched');
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="max-w-sm rounded-2xl">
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
