/** The public web app origin, used for links sent to users (e.g. in email). */
export function publicWebOrigin(value?: string): string {
  const configured = value?.trim() || 'http://localhost:3001';
  let url: URL;
  try {
    url = new URL(configured);
  } catch {
    throw new Error('PUBLIC_WEB_URL must be an HTTP(S) origin');
  }
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    throw new Error('PUBLIC_WEB_URL must be an HTTP(S) origin without path, credentials, query or fragment');
  }
  return url.origin;
}
