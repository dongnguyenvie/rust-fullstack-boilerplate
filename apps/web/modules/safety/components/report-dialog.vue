<script setup lang="ts">
import { CircleCheck } from 'lucide-vue-next';
import { useMutation } from 'villus';
import { ReportReason, ReportUserDocument } from '~/graphql/graphql';
import { operationFailure } from '~/modules/graphql/graphql-errors';
import { useErrorMessage } from '~/modules/graphql/use-error-message';
import { REPORT_DETAILS_MAX, REPORT_REASONS, type SafetyTarget } from '../safety-types';

/**
 * SAF-9..17: reason → optional note (required for "Something else") →
 * `reportUser` with the context and, from a chat, the conversation id →
 * "Thanks, we'll review this". A report also blocks (SAF-10), so `blocked`
 * fires as soon as it is filed; the confirmation stays until closed.
 */
const props = defineProps<{ target: SafetyTarget }>();
const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ blocked: [] }>();

const { t } = useI18n();
const errorMessage = useErrorMessage('safety');
const report = useMutation(ReportUserDocument);
const name = computed(() => props.target.name ?? t('safety.someone'));

const step = ref<'reason' | 'details' | 'done'>('reason');
const reason = ref<ReportReason | null>(null);
const details = ref('');
const errorCode = ref<string | null>(null);

const trimmed = computed(() => details.value.trim());
const detailsMissing = computed(() => reason.value === ReportReason.OTHER && !trimmed.value);

watch(
  () => [open.value, props.target] as const,
  ([isOpen]) => {
    if (!isOpen) return;
    step.value = 'reason';
    reason.value = null;
    details.value = '';
    errorCode.value = null;
  },
  { immediate: true },
);

watch(details, () => {
  if (errorCode.value === 'DETAILS_REQUIRED') errorCode.value = null;
});

async function submit() {
  if (!reason.value || detailsMissing.value) {
    errorCode.value = 'DETAILS_REQUIRED';
    return;
  }
  errorCode.value = null;
  const { error } = await report.execute({
    input: {
      userId: props.target.userId,
      reason: reason.value,
      details: trimmed.value || null,
      context: props.target.context,
      conversationId: props.target.conversationId ?? null,
    },
  });
  const code = error ? operationFailure(error).code : null;
  if (code === 'NOT_FOUND') {
    // The account is gone (or no longer shares the conversation): nothing left to file against.
    open.value = false;
    pushAlert(errorMessage(code), { status: 'info' });
    emit('blocked');
    return;
  }
  if (code) {
    errorCode.value = code;
    return;
  }
  step.value = 'done';
  emit('blocked');
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="max-w-md rounded-xl">
      <template v-if="step === 'reason'">
        <DialogHeader>
          <DialogTitle>{{ $t('safety.report.title', { name }) }}</DialogTitle>
          <DialogDescription>{{ $t('safety.report.reasonPrompt') }}</DialogDescription>
        </DialogHeader>
        <fieldset class="flex flex-col gap-1">
          <legend class="sr-only">{{ $t('safety.report.reasonPrompt') }}</legend>
          <label
            v-for="key in REPORT_REASONS"
            :key="key"
            class="flex cursor-pointer items-center gap-3 rounded-lg border border-transparent px-3 py-2.5 text-sm hover:bg-muted has-[:checked]:border-primary has-[:checked]:bg-muted"
          >
            <input v-model="reason" type="radio" name="safety-report-reason" :value="key" class="size-4 accent-primary" />
            {{ $t(`safety.reasons.${key}`) }}
          </label>
        </fieldset>
        <DialogFooter class="gap-2">
          <Button variant="outline" class="rounded-full" @click="open = false">{{ $t('safety.cancel') }}</Button>
          <Button class="rounded-full" :disabled="!reason" @click="step = 'details'">{{ $t('safety.report.next') }}</Button>
        </DialogFooter>
      </template>

      <template v-else-if="step === 'details'">
        <DialogHeader>
          <DialogTitle>{{ $t(`safety.reasons.${reason}`) }}</DialogTitle>
          <DialogDescription>{{ $t('safety.report.alsoBlocks', { name }) }}</DialogDescription>
        </DialogHeader>
        <div class="flex flex-col gap-2">
          <div class="flex items-baseline justify-between">
            <Label for="safety-report-details">
              {{ reason === ReportReason.OTHER ? $t('safety.report.detailsRequired') : $t('safety.report.details') }}
            </Label>
            <span class="text-xs text-muted-foreground">{{ [...details].length }} / {{ REPORT_DETAILS_MAX }}</span>
          </div>
          <Textarea
            id="safety-report-details"
            v-model="details"
            rows="4"
            :maxlength="REPORT_DETAILS_MAX"
            :placeholder="$t('safety.report.detailsPlaceholder')"
          />
          <p v-if="target.conversationId" class="text-xs text-muted-foreground">{{ $t('safety.report.evidenceNote') }}</p>
        </div>
        <p v-if="errorCode" class="text-sm text-destructive" role="alert">{{ errorMessage(errorCode) }}</p>
        <DialogFooter class="gap-2">
          <Button variant="outline" class="rounded-full" :disabled="report.isFetching.value" @click="step = 'reason'">
            {{ $t('safety.report.back') }}
          </Button>
          <Button
            variant="destructive"
            class="rounded-full"
            :disabled="report.isFetching.value || detailsMissing"
            @click="submit"
          >
            {{ $t('safety.report.submit') }}
          </Button>
        </DialogFooter>
      </template>

      <template v-else>
        <div class="flex flex-col items-center gap-3 py-2 text-center">
          <CircleCheck class="size-12 text-primary" />
          <DialogTitle>{{ $t('safety.report.doneTitle') }}</DialogTitle>
          <DialogDescription>{{ $t('safety.report.doneBody', { name }) }}</DialogDescription>
        </div>
        <DialogFooter>
          <Button class="w-full rounded-full" @click="open = false">{{ $t('safety.report.close') }}</Button>
        </DialogFooter>
      </template>
    </DialogContent>
  </Dialog>
</template>
