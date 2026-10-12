import { AdminAppConfigDocument, AdminUpdateAppConfigDocument, type AdminUpdateAppConfigInput, type AppConfigFieldsFragment } from '~/graphql';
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
    if (!result.error) config.value = result.data.adminAppConfig.appConfig;
  }

  async function save(input: AdminUpdateAppConfigInput) {
    saving.value = true;
    const result = await adminRequest(AdminUpdateAppConfigDocument, { input });
    saving.value = false;
    error.value = result.error;
    if (!result.error) config.value = result.data.adminUpdateAppConfig.appConfig;
    return !result.error;
  }

  return { config, loading, saving, error, load, save };
}
