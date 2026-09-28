import { AdminAppConfigDocument, UpdateAppConfigDocument, type AppConfigFieldsFragment, type UpdateAppConfigInput } from '~/graphql/graphql';
import { adminRequest, type AdminOperationError } from '~/modules/admin/admin-client';

export type AppConfig = AppConfigFieldsFragment;

/** Min / latest versions, store URLs and maintenance (APP-21..28, `app_config:write`). */
export function useAdminAppConfig() {
  const config = ref<AppConfig | null>(null);
  const loading = ref(true);
  const saving = ref(false);
  const error = ref<AdminOperationError | null>(null);

  async function load() {
    const result = await adminRequest(AdminAppConfigDocument, {});
    loading.value = false;
    error.value = result.error;
    if (!result.error) config.value = result.data.adminAppConfig;
  }

  async function save(input: UpdateAppConfigInput) {
    saving.value = true;
    const result = await adminRequest(UpdateAppConfigDocument, { input });
    saving.value = false;
    error.value = result.error;
    if (!result.error) config.value = result.data.updateAppConfig;
    return !result.error;
  }

  return { config, loading, saving, error, load, save };
}
