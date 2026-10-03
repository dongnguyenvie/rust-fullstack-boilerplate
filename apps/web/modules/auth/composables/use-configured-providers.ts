/**
 * Which social sign-in providers this deployment has credentials for. A
 * provider without a client id is hidden, and with none at all the sign-in
 * card starts straight at the email field (no "or" divider).
 */
export function useConfiguredProviders() {
  const config = useRuntimeConfig().public;
  const googleClientId = String(config.googleClientId || '');
  const facebookAppId = String(config.facebookAppId || '');
  const appleServicesId = String(config.appleServicesId || '');
  return {
    googleClientId,
    facebookAppId,
    appleServicesId,
    any: !!(googleClientId || facebookAppId || appleServicesId),
  };
}
