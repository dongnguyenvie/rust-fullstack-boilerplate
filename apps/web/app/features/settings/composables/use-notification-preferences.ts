import { useMutation, useQuery } from 'villus';
import { NotificationPreferencesDocument, UpdateNotificationPreferencesDocument } from '~/graphql';
import { operationFailure, type ApiFailure } from '~/core/graphql/graphql-errors';
import { ref } from 'vue';

export type NotificationPreferenceKey = 'newMatch' | 'newMessage' | 'superLike' | 'accountUpdates';

/** NTF-13, NTF-26: per-type push toggles for the member's phones, saved at once and switched back if the save fails. */
export function useNotificationPreferences() {
  const query = useQuery({ query: NotificationPreferencesDocument, fetchOnMount: false });
  const save = useMutation(UpdateNotificationPreferencesDocument);
  const preferences = ref<Record<NotificationPreferenceKey, boolean>>({
    newMatch: true,
    newMessage: true,
    superLike: true,
    accountUpdates: true,
  });
  const loaded = ref(false);
  const saving = ref<NotificationPreferenceKey | null>(null);

  async function refresh() {
    const result = await query.execute();
    if (result.data) preferences.value = { ...result.data.notificationPreferences.preferences };
    loaded.value = !result.error;
  }

  async function choose(key: NotificationPreferenceKey, value: boolean): Promise<ApiFailure | null> {
    const previous = preferences.value[key];
    preferences.value[key] = value;
    saving.value = key;
    const result = await save.execute({ input: { [key]: value } });
    saving.value = null;
    if (result.error || !result.data) {
      preferences.value[key] = previous;
      return operationFailure(result.error);
    }
    preferences.value = { ...result.data.updateNotificationPreferences.preferences };
    return null;
  }

  return { preferences, loaded, saving, refresh, choose };
}
