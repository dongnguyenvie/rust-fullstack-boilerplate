import { sessionStore } from '@/features/session';
import { reportError } from '@/lib/observability';

/**
 * Deep links (NTF-16..18): `heartflint://matches/<id>`, `heartflint://chats/<id>`,
 * `heartflint://calls/<id>` (CHA-116), `heartflint://discover` and `heartflint://verification` (NTF-27) map to app routes. The link host is the first path segment.
 */
const LINK = /^(matches|chats|calls|discover|verification)(?:\/([^/?#]+))?\/?(?:[?#].*)?$/;

/** App path for a deep link, a push `data.url` or a system path; null when it is not one of ours. */
export function pathFromLink(link: string | null | undefined): string | null {
  if (!link) return null;
  // `exp://host/--/chats/1` (Expo Go), `heartflint://chats/1` and `/chats/1` all become `chats/1`.
  const rest = link
    .replace(/^.*\/--\//, '')
    .replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')
    .replace(/^\/+/, '');
  const found = LINK.exec(rest);
  if (!found) return null;
  const [, target, id] = found;
  if (target === 'discover') return '/discover';
  if (target === 'verification') return '/profile/verification';
  if (target === 'calls') return id ? `/call/${encodeURIComponent(id)}` : '/chat';
  if (!id) return target === 'chats' ? '/chat' : '/matches';
  return target === 'chats' ? `/chat/${encodeURIComponent(id)}` : `/matches/${encodeURIComponent(id)}`;
}

/** NTF-17: a link opened before the member reaches the tabs waits here until they do. */
let pending: string | null = null;
const listeners = new Set<() => void>();

export const pendingLink = {
  get: () => pending,
  set(path: string | null) {
    pending = path;
    listeners.forEach((listener) => listener());
  },
  take() {
    const path = pending;
    pending = null;
    return path;
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

/** Same rule as `useAuthRoute`: only a signed-in, consented, onboarded member can open a target. */
export async function canOpenLinkNow() {
  await sessionStore.bootstrap();
  const { status, member, needsConsent } = sessionStore.getState();
  return status === 'signedIn' && !needsConsent && member?.status !== 'ONBOARDING';
}

/**
 * Expo Router system-path hook (`app/+native-intent.tsx`): rewrites our links to app routes;
 * before sign-in the target is kept and the app opens at its start (`/`), which routes to sign-in.
 */
export async function redirectLink(path: string): Promise<string> {
  const target = pathFromLink(path);
  if (!target) return path;
  if (await canOpenLinkNow().catch((e) => { reportError(e, 'notifications.link'); return false; })) return target;
  pendingLink.set(target);
  return '/';
}
