<script setup lang="ts">
import { AppealDecision } from '~/graphql/graphql';
import type { AdminOperationError } from '~/modules/admin/admin-client';
import { useAdminErrorMessage } from '~/modules/admin/admin-errors';
import { SANCTION_RULES } from '~/modules/admin/admin-moderation';

/**
 * Uphold or overturn an appeal (MOD-85, MOD-86) with an internal note of at
 * least 10 characters. The parent runs the decision and reports back `error`.
 */
const props = defineProps<{ decision: AppealDecision; saving: boolean; error: AdminOperationError | null }>();
const emit = defineEmits<{ confirm: [note: string] }>();
const open = defineModel<boolean>('open', { required: true });

const errorMessage = useAdminErrorMessage();
const note = ref('');
const noteLength = computed(() => note.value.trim().length);
const key = computed(() => (props.decision === AppealDecision.OVERTURN ? 'overturn' : 'uphold'));

watch(open, (isOpen) => {
  if (isOpen) note.value = '';
});

function submit() {
  if (noteLength.value >= SANCTION_RULES.noteMin) emit('confirm', note.value.trim());
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="max-w-lg">
      <DialogHeader>
        <DialogTitle>{{ $t(`admin.queues.appeal.${key}.title`) }}</DialogTitle>
        <DialogDescription>{{ $t(`admin.queues.appeal.${key}.effect`) }}</DialogDescription>
      </DialogHeader>

      <div class="grid gap-2">
        <div class="flex items-baseline justify-between">
          <Label for="admin-appeal-note">{{ $t('admin.actions.note') }}</Label>
          <span class="text-xs text-muted-foreground">{{ noteLength }} / {{ SANCTION_RULES.noteMax }}</span>
        </div>
        <Textarea id="admin-appeal-note" v-model="note" rows="4" :maxlength="SANCTION_RULES.noteMax" />
        <p class="text-xs text-muted-foreground">{{ $t('admin.actions.noteHint', { min: SANCTION_RULES.noteMin }) }}</p>
      </div>

      <p v-if="error" class="text-sm text-destructive" role="alert">{{ errorMessage(error) }}</p>

      <DialogFooter class="gap-2">
        <Button variant="outline" :disabled="saving" @click="open = false">{{ $t('admin.actions.cancel') }}</Button>
        <Button
          :variant="decision === AppealDecision.OVERTURN ? 'default' : 'destructive'"
          :disabled="saving || noteLength < SANCTION_RULES.noteMin"
          @click="submit"
        >
          {{ $t(`admin.queues.appeal.${key}.confirm`) }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
