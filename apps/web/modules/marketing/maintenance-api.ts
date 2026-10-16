import { AppStatusDocument, DevicePlatform } from '~/graphql';
import { apiRequest } from '~/core/graphql/api-request';

export interface MaintenanceState {
  enabled: boolean;
  messageEn?: string | null;
  messageVi?: string | null;
  endsAt?: string | null;
}

/**
 * Whether the API is in maintenance mode (APP-21, APP-25), asked as the web
 * platform. Fail-open (APP-27): an unreachable API is not maintenance, so a
 * network blip never locks the member app; maintenance is also caught on the next request.
 */
export async function fetchMaintenance(): Promise<MaintenanceState | null> {
  const { data } = await apiRequest(AppStatusDocument, { platform: DevicePlatform.WEB, version: '0.0.0' });
  return data?.appStatus.maintenance.enabled ? data.appStatus.maintenance : null;
}
