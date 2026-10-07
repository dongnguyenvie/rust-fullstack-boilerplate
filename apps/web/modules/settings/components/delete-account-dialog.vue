<script setup lang="ts">
import { useErrorMessage } from '~/modules/graphql/use-error-message';
import type { AccountSettingsState } from '../composables/use-account-settings';

/**
 * ACC-60 / ACC-104: confirm screen with an optional reason (≤ 500), the
 * 30-day restore window and the store-subscription note. On success the
 * browser is signed out and the member lands on the home page.
 */
const props = defineProps<{ state: AccountSettingsState }>();
const open = defineModel<boolean>('open', { required: true });

const REASON_MAX = 500;
const { t, locale } = useI18n();
const settingsError = useErrorMessage('settings');
const reason = ref('');
const acknowledged = ref(false);
const message = computed(() => settingsError(props.state.errorCode.value));

watch(open, (isOpen) => {
  if (isOpen) {
    reason.value = '';
    acknowledged.value = false;
  }
});

async function confirmDelete() {
  const purgeAt = await props.state.deleteAccount(reason.value);
  if (!purgeAt) return;
  open.value = false;
  const date = new Intl.DateTimeFormat(locale.value, { dateStyle: 'long' }).format(new Date(purgeAt));
  pushAlert(t('settings.delete.done', { date }), { status: 'info', timeout: 10_000 });
  await navigateTo('/', { replace: true });
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="max-w-md rounded-xl">
      <DialogHeader>
        <DialogTitle>{{ $t('settings.delete.confirmTitle') }}</DialogTitle>
        <DialogDescription>{{ $t('settings.delete.confirmBody') }}</DialogDescription>
      </DialogHeader>

      <ul class="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        <li>{{ $t('settings.delete.restoreNote') }}</li>
        <li>{{ $t('settings.delete.matchesNote') }}</li>
        <li>{{ $t('settings.delete.subscriptionNote') }}</li>
      </ul>

      <div class="flex flex-col gap-2">
        <div class="flex items-baseline justify-between">
          <Label for="settings-delete-reason">{{ $t('settings.delete.reason') }}</Label>
          <span class="text-xs text-muted-foreground">{{ [...reason].length }} / {{ REASON_MAX }}</span>
        </div>
        <Textarea
          id="settings-delete-reason"
          v-model="reason"
          rows="3"
          :maxlength="REASON_MAX"
          :placeholder="$t('settings.delete.reasonPlaceholder')"
        />
      </div>

      <label class="flex items-start gap-2 text-sm">
        <Checkbox v-model="acknowledged" class="mt-0.5" />
        <span>{{ $t('settings.delete.acknowledge') }}</span>
      </label>

      <p v-if="message" class="text-sm text-destructive" role="alert">{{ message }}</p>

      <DialogFooter class="gap-2">
        <Button variant="outline" class="rounded-full" @click="open = false">{{ $t('settings.delete.cancel') }}</Button>
        <Button
          variant="destructive"
          class="rounded-full"
          :disabled="!acknowledged || state.deleting.value"
          @click="confirmDelete"
        >
          {{ $t('settings.delete.confirm') }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
