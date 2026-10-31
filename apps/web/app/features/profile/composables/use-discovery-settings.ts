import {
  myDiscoverySettings,
  updateDiscoverySettings,
} from '~/core/api/__generated__/member/profiles/profiles';
import type { DiscoverySettings, UpdateDiscoverySettingsInput } from '~/core/api/__generated__/member/models';
import { apiFailure, errorFailure, WebErrorCode, type ApiFailure } from '~/core/api/api-errors';
import { ref } from 'vue';

/** The settings as the form holds them: `showGenders` is always a list. */
export type DiscoverySettingsData = Omit<DiscoverySettings, 'showGenders'> & {
  showGenders: NonNullable<DiscoverySettings['showGenders']>;
};

function normalize(settings: DiscoverySettings): DiscoverySettingsData {
  return { ...settings, showGenders: settings.showGenders ?? [] };
}

/**
 * Discovery settings (PRO-50..56). Each control saves on its own when the
 * member lets go of it; a refusal rolls the control back and keeps the failure
 * for the page to show. Changes apply to the next deck request (PRO-54).
 */
export function useDiscoverySettings() {
  const settings = ref<DiscoverySettingsData | null>(null);
  const failure = ref<ApiFailure | null>(null);
  const loadFailure = ref<ApiFailure | null>(null);
  const loading = ref(false);
  const saving = ref(false);

  async function refresh(): Promise<ApiFailure | null> {
    loadFailure.value = null;
    loading.value = true;
    try {
      settings.value = normalize((await myDiscoverySettings()).settings);
      return null;
    } catch (error) {
      loadFailure.value = errorFailure(error);
      return loadFailure.value;
    } finally {
      loading.value = false;
    }
  }

  async function save(input: UpdateDiscoverySettingsInput): Promise<ApiFailure | null> {
    const previous = settings.value;
    // Nothing to save onto before the first load.
    if (!previous) return apiFailure(WebErrorCode.UNKNOWN);
    failure.value = null;
    settings.value = { ...previous, ...(input as Partial<DiscoverySettingsData>) };
    saving.value = true;
    try {
      settings.value = normalize((await updateDiscoverySettings(input)).settings);
      return null;
    } catch (error) {
      settings.value = previous;
      failure.value = errorFailure(error);
      return failure.value;
    } finally {
      saving.value = false;
    }
  }

  return { settings, failure, loadFailure, loading, saving, refresh, save };
}
