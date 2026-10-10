/**
 * Which social sign-in providers this deployment has credentials for. A
 * provider without a client id is hidden, and with none at all the sign-in
 * card starts straight at the email field (no "or" divider). Apple's redirect
 * URI falls back to this origin. Components read provider config only from
 * here (ENG-261).
 */
export function useConfiguredProviders() {
  const config = useRuntimeConfig().public;
  const googleClientId = String(config.googleClientId || '');
  const facebookAppId = String(config.facebookAppId || '');
  const appleServicesId = String(config.appleServicesId || '');
  const appleRedirectUri = String(config.appleRedirectUri || '') || (import.meta.client ? window.location.origin : '');
  return {
    googleClientId,
    facebookAppId,
    appleServicesId,
    appleRedirectUri,
    any: !!(googleClientId || facebookAppId || appleServicesId),
  };
}
