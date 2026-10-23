import { useMutation, useQuery } from 'villus';
import {
  MyDiscoverySettingsDocument,
  UpdateDiscoverySettingsDocument,
  type DiscoverySettingsFieldsFragment,
  type UpdateDiscoverySettingsInput,
} from '~/graphql';
import { apiFailure, operationFailure, WebErrorCode, type ApiFailure } from '~/core/graphql/graphql-errors';
import { ref } from 'vue';

/**
 * Discovery settings (PRO-50..56). Each control saves on its own when the
 * member lets go of it; a refusal rolls the control back and keeps the failure
 * for the page to show. Changes apply to the next deck request (PRO-54).
 */
export function useDiscoverySettings() {
  const settings = ref<DiscoverySettingsFieldsFragment | null>(null);
  const failure = ref<ApiFailure | null>(null);
  const loadFailure = ref<ApiFailure | null>(null);

  const query = useQuery({ query: MyDiscoverySettingsDocument, fetchOnMount: false });
  const update = useMutation(UpdateDiscoverySettingsDocument);

  async function refresh(): Promise<ApiFailure | null> {
    loadFailure.value = null;
    const { data, error } = await query.execute();
    if (error || !data) {
      loadFailure.value = operationFailure(error);
      return loadFailure.value;
    }
    settings.value = data.myDiscoverySettings.settings;
    return null;
  }

  async function save(input: UpdateDiscoverySettingsInput): Promise<ApiFailure | null> {
    const previous = settings.value;
    // Nothing to save onto before the first load.
    if (!previous) return apiFailure(WebErrorCode.UNKNOWN);
    failure.value = null;
    settings.value = { ...previous, ...(input as Partial<DiscoverySettingsFieldsFragment>) };
    const { data, error } = await update.execute({ input });
    if (error || !data) {
      settings.value = previous;
      failure.value = operationFailure(error);
      return failure.value;
    }
    settings.value = data.updateDiscoverySettings.settings;
    return null;
  }

  return {
    settings,
    failure,
    loadFailure,
    loading: query.isFetching,
    saving: update.isFetching,
    refresh,
    save,
  };
}
