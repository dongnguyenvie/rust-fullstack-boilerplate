import { useMutation, useQuery } from 'villus';
import {
  MyDiscoverySettingsDocument,
  UpdateDiscoverySettingsDocument,
  type DiscoverySettingsFieldsFragment,
  type UpdateDiscoverySettingsInput,
} from '~/graphql';
import { operationFailure } from '~/modules/graphql/graphql-errors';

/**
 * Discovery settings (PRO-50..56). Each control saves on its own when the
 * member lets go of it; a refusal rolls the control back and keeps the code
 * for the page to show. Changes apply to the next deck request (PRO-54).
 */
export function useDiscoverySettings() {
  const settings = ref<DiscoverySettingsFieldsFragment | null>(null);
  const errorCode = ref<string | null>(null);
  const loadFailed = ref(false);

  const query = useQuery({ query: MyDiscoverySettingsDocument, fetchOnMount: false });
  const update = useMutation(UpdateDiscoverySettingsDocument);

  async function load(): Promise<boolean> {
    loadFailed.value = false;
    const { data, error } = await query.execute({ cachePolicy: 'network-only' });
    if (error || !data) {
      loadFailed.value = true;
      return false;
    }
    settings.value = data.myDiscoverySettings.settings;
    return true;
  }

  async function save(input: UpdateDiscoverySettingsInput): Promise<boolean> {
    const previous = settings.value;
    if (!previous) return false;
    errorCode.value = null;
    settings.value = { ...previous, ...(input as Partial<DiscoverySettingsFieldsFragment>) };
    const { data, error } = await update.execute({ input });
    if (error || !data) {
      settings.value = previous;
      errorCode.value = operationFailure(error!).code;
      return false;
    }
    settings.value = data.updateDiscoverySettings.settings;
    return true;
  }

  return { settings, errorCode, loadFailed, loading: query.isFetching, saving: update.isFetching, load, save };
}
