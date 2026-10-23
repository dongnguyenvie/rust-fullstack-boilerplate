import {
  AdminAppConfigDocument,
  AdminUpdateAppConfigDocument,
  type AdminUpdateAppConfigInput,
  type AppConfigFieldsFragment,
} from '~/graphql';
import { adminRequest } from '~/features/admin/admin-client';
import type { ApiFailure } from '~/core/graphql/graphql-errors';
import { ref } from 'vue';

export type AppConfig = AppConfigFieldsFragment;

/** Min / latest versions, store URLs and maintenance (APP-21..28, `app_config:write`). */
export function useAdminAppConfig() {
  const config = ref<AppConfig | null>(null);
  const loading = ref(true);
  const saving = ref(false);
  const failure = ref<ApiFailure | null>(null);

  async function refresh() {
    const result = await adminRequest(AdminAppConfigDocument, {});
    loading.value = false;
    failure.value = result.failure;
    if (!result.failure) config.value = result.data.adminAppConfig.appConfig;
  }

  async function save(input: AdminUpdateAppConfigInput): Promise<ApiFailure | null> {
    saving.value = true;
    const result = await adminRequest(AdminUpdateAppConfigDocument, { input });
    saving.value = false;
    failure.value = result.failure;
    if (!result.failure) config.value = result.data.adminUpdateAppConfig.appConfig;
    return result.failure;
  }

  return { config, loading, saving, failure, refresh, save };
}
