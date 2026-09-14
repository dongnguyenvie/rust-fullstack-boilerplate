/**
 * Single reader for the persisted access token. The villus client and any
 * non-villus request path must agree on where the token lives; two copies of
 * this logic is how one of them keeps sending anonymous requests after the
 * storage key changes.
 */
export function readAccessToken(): string | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem('auth');
    return raw ? ((JSON.parse(raw) as { token?: string }).token ?? null) : null;
  } catch {
    // Corrupt storage is not worth failing a request over — send it anonymous
    // and let the API reject it.
    return null;
  }
}

export function authHeaders(): Record<string, string> {
  const token = readAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}
