/** "1 Nov 2026" in the app language. */
export function formatLegalDate(iso: string, language: string): string {
  return new Date(iso).toLocaleDateString(language, { day: 'numeric', month: 'short', year: 'numeric' });
}
