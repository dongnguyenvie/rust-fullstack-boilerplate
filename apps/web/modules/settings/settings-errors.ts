/** i18n key for a settings error code, falling back to the generic message. */
export function settingsErrorKey(code: string, te: (key: string) => boolean): string {
  const key = `settings.errors.${code}`;
  return te(key) ? key : 'settings.errors.generic';
}
