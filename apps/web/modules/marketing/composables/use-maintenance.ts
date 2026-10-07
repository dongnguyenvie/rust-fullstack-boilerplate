import { PublicAppStatusDocument, DevicePlatform } from '~/graphql/graphql';
import { publicQuery } from '../public-api';

export interface MaintenanceState {
  enabled: boolean;
  messageEn?: string | null;
  messageVi?: string | null;
  endsAt?: string | null;
}

/**
 * Whether the API is in maintenance mode (APP-21, APP-25), asked as the web
 * platform. Fail-open (APP-27): an unreachable API is not maintenance, so a
 * network blip never locks the member app.
 */
export async function fetchMaintenance(): Promise<MaintenanceState | null> {
  try {
    const { appStatus } = await publicQuery(PublicAppStatusDocument, { platform: DevicePlatform.WEB, version: '0.0.0' });
    return appStatus.maintenance.enabled ? appStatus.maintenance : null;
  } catch {
    // Unreachable API: the page renders as usual; maintenance is also caught on the next request.
    return null;
  }
}
