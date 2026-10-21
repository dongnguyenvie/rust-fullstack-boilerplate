/**
 * Demo deployments (NUXT_PUBLIC_DEMO_CONTACT_NAME / NUXT_PUBLIC_DEMO_CONTACT_EMAIL): who to ask for a sign-in
 * code. `null` when neither is set, so a real deployment shows no notice.
 * Components read this config only from here (ENG-261).
 */
export function useDemoNotice(): { name: string; email: string } | null {
  const config = useRuntimeConfig().public;
  const name = String(config.demoContactName || '');
  const email = String(config.demoContactEmail || '');
  return name || email ? { name, email } : null;
}
