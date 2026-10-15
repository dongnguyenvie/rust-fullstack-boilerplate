<script setup lang="ts">
import { useMutation, useQuery } from 'villus';
import { NotificationPreferencesDocument, UpdateNotificationPreferencesDocument } from '~/graphql';
import { operationFailure } from '~/core/graphql/graphql-errors';
import { useErrorMessage } from '~/core/graphql/composables/use-error-message';

type Key = 'newMatch' | 'newMessage' | 'superLike' | 'accountUpdates';
const KEYS: Key[] = ['newMatch', 'newMessage', 'superLike', 'accountUpdates'];

/** NTF-13, NTF-26: per-type push toggles for the member's phones, saved at once and switched back if the save fails. */
const settingsError = useErrorMessage('settings');
const query = useQuery({ query: NotificationPreferencesDocument, fetchOnMount: false });
const save = useMutation(UpdateNotificationPreferencesDocument);
const preferences = ref<Record<Key, boolean>>({ newMatch: true, newMessage: true, superLike: true, accountUpdates: true });
const loaded = ref(false);
const saving = ref<Key | null>(null);

onMounted(async () => {
  const result = await query.execute();
  if (result.data) preferences.value = { ...result.data.notificationPreferences.preferences };
  loaded.value = !result.error;
});

async function choose(key: Key, value: boolean) {
  const previous = preferences.value[key];
  preferences.value[key] = value;
  saving.value = key;
  const result = await save.execute({ input: { [key]: value } });
  saving.value = null;
  if (result.error || !result.data) {
    preferences.value[key] = previous;
    pushAlert(settingsError(operationFailure(result.error)), { status: 'error' });
    return;
  }
  preferences.value = { ...result.data.updateNotificationPreferences.preferences };
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <label v-for="key in KEYS" :key="key" class="flex items-center justify-between gap-4">
      <span class="min-w-0">
        <span class="block font-medium">{{ $t(`settings.notifications.types.${key}.title`) }}</span>
        <span class="block text-sm text-muted-foreground">{{ $t(`settings.notifications.types.${key}.body`) }}</span>
      </span>
      <Switch
        :model-value="preferences[key]"
        :disabled="!loaded || saving === key"
        @update:model-value="(value: boolean) => choose(key, value)"
      />
    </label>
    <p class="text-sm text-muted-foreground">{{ $t('settings.notifications.hint') }}</p>
  </div>
</template>
